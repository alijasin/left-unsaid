'use client';
import SiteActivity from './site-activity.jsx';

import {createContext,useContext,useEffect,useRef,useState} from 'react';
import {useAuth} from '@clerk/nextjs';
import catalogue from '../public/catalogue.json';
import {progressKey,mergeReading,positionAnchor} from '../public/reading-model.js';
const Context=createContext({rows:[],loading:true,userId:null,error:'',manual:async()=>{},refresh:()=>{}});
export const useReading=()=>useContext(Context);
const known=new Set(catalogue.plays.map(p=>p.slug));
async function request(method='GET',body,keepalive=false){
 const response=await fetch('/api/progress',{method,credentials:'same-origin',cache:'no-store',keepalive,headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
 const data=await response.json();if(!response.ok&&response.status!==409){if(method!=='GET')document.dispatchEvent(new CustomEvent('margin:request-error',{detail:{area:'progress'}}));throw Error('Reading sync is unavailable. Please try again.');}return data;
}
function safeRows(value){return Array.isArray(value)?value.filter(r=>known.has(r.play)&&catalogue.plays.find(p=>p.slug===r.play).readingSections.some(s=>s.id===r.scene&&s.total===r.total)&&[r.block,r.offset,r.furthest,r.total,r.revision].every(Number.isInteger)&&r.block>=0&&r.offset>=0&&r.furthest>=0&&r.total>0&&r.furthest<=r.total&&r.revision>=0&&typeof r.completed==='boolean'):[];}

export function ReadingProvider({children,userId=null,ready=true}){
 const scope=ready?(userId||'guest'):'loading',control=useRef(null);
 const [state,setState]=useState({scope:'loading',rows:[],loading:true,error:''});
 useEffect(()=>{
  if(!ready){setState({scope,rows:[],loading:true,error:''});return;}
  const storageKey='margin-progress-v1:'+scope;let alive=true,initialized=!userId,sending=false,rows=[],queue=new Map(),error='';
  if(userId)try{localStorage.setItem('margin-progress-accounts-used','1');}catch{}
  try{rows=safeRows(JSON.parse(localStorage.getItem(storageKey)||'[]'));}catch{}
  for(const row of rows)if(userId&&row.dirty)queue.set(progressKey(row),row);
  function publish(){
   if(!alive)return;
   try{localStorage.setItem(storageKey,JSON.stringify(rows.map(row=>({...row,dirty:queue.has(progressKey(row))}))));}catch{error='This browser could not save reading progress.';}
   setState({scope,rows:[...rows],loading:!initialized,error});
   document.dispatchEvent(new CustomEvent('margin:progress-data',{detail:{rows,ready:initialized,userId,error}}));
  }
  function replace(row){rows=[...rows.filter(r=>progressKey(r)!==progressKey(row)),row];}
  async function refresh(){
   if(!userId){initialized=true;publish();return;}
   try{
    const data=await request();if(!alive)return;
    const remote=new Map(data.progress.map(r=>[progressKey(r),r]));
    for(const row of rows){const server=remote.get(progressKey(row));if(server&&server.revision>row.revision)queue.delete(progressKey(row));else if(queue.has(progressKey(row))||row.revision>(server?.revision??-1))remote.set(progressKey(row),row);}
    rows=[...remote.values()];error='';
   }catch(e){if(alive)error=e.message;}finally{initialized=true;publish();}
  }
  async function flush(keepalive=false){
   if(!userId||sending||!initialized||!queue.size)return;
   sending=true;const [key,sample]=queue.entries().next().value;
   try{
    const data=await request('PUT',{play:sample.play,scene:sample.scene,block:sample.block,offset:sample.offset,furthest:sample.furthest,completed:sample.completed,revision:sample.revision,observedAt:sample.lastReadAt},keepalive);
    if(!alive)return;
    const current=rows.find(r=>progressKey(r)===key);
    if(!current||current.revision<=data.progress.revision){
     if(data.conflict||queue.get(key)===sample){queue.delete(key);replace(mergeReading(current,data.progress));}else replace(mergeReading(data.progress,current));
    }
    error='';publish();
   }catch(e){if(alive){error=e.message;publish();}}finally{sending=false;}
  }
  function sample(event){
   if(!initialized)return;const next=event.detail;
   if(!known.has(next.play))return;
   const key=progressKey(next),previous=rows.find(r=>progressKey(r)===key);
   if(previous&&previous.revision!==next.revision)return;
   const row=mergeReading(previous,{...next,lastReadAt:new Date().toISOString(),updatedAt:new Date().toISOString()});
   replace(row);if(userId)queue.set(key,row);publish();
  }
  async function manual(play,scene,action,position=0){
   let row;
   if(userId){const data=await request('PATCH',{play,scene,action,position});row=data.progress;}
   else{
    const source=await fetch('/plays/'+play+'.json').then(r=>{if(!r.ok)throw Error('The play could not be opened.');return r.json();}),section=source.scenes.find(s=>s.id===scene);
    if(!section)throw Error('Choose a valid scene.');
    const total=catalogue.plays.find(p=>p.slug===play).readingSections.find(s=>s.id===scene).total;
    position=action==='read'?total:action==='reset'?0:Math.max(0,Math.min(total,position));
    const previous=rows.find(r=>r.play===play&&r.scene===scene);
    row={play,scene,...positionAnchor(section,position),position,furthest:position,total,completed:action==='read',revision:(previous?.revision||0)+1,lastReadAt:action==='reset'?null:new Date().toISOString(),updatedAt:new Date().toISOString()};
   }
   if(!alive)return;queue.delete(progressKey(row));replace(row);error='';publish();return row;
  }
  const onReady=()=>publish(),onExit=()=>flush(true),onFocus=()=>{refresh().then(()=>flush());};
  const onStorage=event=>{if(event.key!==storageKey)return;try{const incoming=safeRows(JSON.parse(event.newValue||'[]'));for(const row of incoming){const old=rows.find(r=>progressKey(r)===progressKey(row));if(!old||row.revision>old.revision){queue.delete(progressKey(row));replace(row);}}publish();}catch{}};
  control.current={manual,refresh:onFocus};publish();refresh();
  document.addEventListener('margin:progress-sample',sample);document.addEventListener('margin:reading-ready',onReady);
  window.addEventListener('pagehide',onExit);window.addEventListener('focus',onFocus);window.addEventListener('online',onFocus);window.addEventListener('storage',onStorage);
  const timer=setInterval(()=>flush(),15000);
  return()=>{onExit();alive=false;clearInterval(timer);document.removeEventListener('margin:progress-sample',sample);document.removeEventListener('margin:reading-ready',onReady);window.removeEventListener('pagehide',onExit);window.removeEventListener('focus',onFocus);window.removeEventListener('online',onFocus);window.removeEventListener('storage',onStorage);};
 },[scope,userId,ready]);
 const visible=state.scope===scope?state:{rows:[],loading:true,error:''};
 return <Context.Provider value={{...visible,userId,manual:(...args)=>control.current?.manual(...args),refresh:()=>control.current?.refresh()}}><SiteActivity userId={userId} ready={ready}/>{children}</Context.Provider>;
}
export function ClerkReadingProvider({children}){const {isLoaded,userId}=useAuth();return <ReadingProvider userId={userId||null} ready={isLoaded}>{children}</ReadingProvider>;}

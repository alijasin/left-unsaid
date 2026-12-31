'use client';
import {useEffect} from 'react';
import {usePathname} from 'next/navigation';
import {activityPage} from '../lib/activity-page.js';
export default function SiteActivity({userId,ready}){
 const pathname=usePathname();
 useEffect(()=>{if(!ready)return;let alive=true;const sent=new Set(),pending=new Map();
  async function send(event){pending.set(event.id,event);try{const response=await fetch('/api/activity',{method:'POST',credentials:'same-origin',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify(event.kind==='page'?{...event,referrer:(()=>{try{return document.referrer?new URL(document.referrer).origin:'';}catch{return '';}})()}:event)});if(response.ok||response.status<500)pending.delete(event.id);}catch{}}
  function emit(kind,area,play){if(document.hidden||!globalThis.crypto?.getRandomValues)return;const bytes=crypto.getRandomValues(new Uint8Array(16));bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;const hex=[...bytes].map(b=>b.toString(16).padStart(2,'0')).join(''),id=[hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');send({id,kind,area,play});}
  const {area,play}=activityPage(pathname);
  // Deduplicate hydration while allowing client-side navigation to be counted.
  const key='margin-page-event:'+performance.timeOrigin+':'+pathname;try{if(area&&!sessionStorage.getItem(key)){sessionStorage.setItem(key,'1');emit('page',area,play);}}catch{if(area)emit('page',area,play);}
  function reading(event){const day=new Date().toISOString().slice(0,10),key='margin-active:'+day+':'+(userId||'guest')+':'+event.detail.play+':'+event.detail.scene;if(sent.has(key))return;try{if(sessionStorage.getItem(key))return;sessionStorage.setItem(key,'1');}catch{}sent.add(key);emit('reading','reader',event.detail.play);}
  function failure(event){if(['annotation','bookmark','progress'].includes(event.detail?.area))emit('save_error',event.detail.area,play);}
  function retry(){if(alive)for(const event of pending.values())send(event);}
  document.addEventListener('margin:progress-sample',reading);document.addEventListener('margin:request-error',failure);window.addEventListener('online',retry);window.addEventListener('focus',retry);return()=>{alive=false;document.removeEventListener('margin:progress-sample',reading);document.removeEventListener('margin:request-error',failure);window.removeEventListener('online',retry);window.removeEventListener('focus',retry);};
 },[userId,ready,pathname]);return null;
}

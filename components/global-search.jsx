'use client';
import {useEffect,useId,useRef,useState} from 'react';
import {passageHref} from '../public/passage-url.js';
import styles from './global-search.module.css';

const empty={writers:[],plays:[],readers:[],results:[]};
const searchHref=query=>'/search?'+new URLSearchParams({q:query.trim()});
const focusInput=input=>{input?.focus();};

function Matches({data,compact}){
 const groups=[
  {title:'Writers',items:data.writers||[],label:item=>item.name,detail:item=>[item.years,item.works+' '+(item.works===1?'work':'works')].filter(Boolean).join(' · ')},
  {title:'Works',items:data.plays||[],label:item=>item.title,detail:item=>item.author},
  {title:'Readers',items:data.readers||[],label:item=>item.name,detail:item=>item.annotations+' '+(item.annotations===1?'annotation':'annotations')+' · '+item.helpfulVotes+' helpful votes'}
 ];
 return <div className={styles.matches}>
  {groups.filter(group=>group.items.length).map(group=><section className={styles.group} aria-label={group.title} key={group.title}>
   <h3>{group.title}</h3>
   {group.items.slice(0,compact?4:20).map(item=><a className={styles.result} href={item.href} key={item.id||item.slug}><span><strong>{group.label(item)}</strong><small>{group.detail(item)}</small></span><span aria-hidden="true">↗</span></a>)}
  </section>)}
  {data.results?.length>0&&<section className={styles.group} aria-label="Passages and notes"><h3>Passages &amp; notes</h3>{data.results.slice(0,compact?6:40).map((item,index)=><a className={styles.passage} href={passageHref(item)} key={item.play+'-'+item.scene+'-'+item.block+'-'+index}><small>{item.title} · {item.sceneName} · {item.kind}</small><p>{item.quote}</p></a>)}</section>}
 </div>;
}

export function SearchPanel({initialQuery='',initialData=null,compact=false,inputRef}){
 const [query,setQuery]=useState(initialQuery),[data,setData]=useState(initialData||empty),[status,setStatus]=useState('');
 const id=useId(),trimmed=query.trim();
 useEffect(()=>{
  if(trimmed.length<2){setData(empty);setStatus('');return;}
  if(initialData&&trimmed===initialQuery.trim()){setData(initialData);setStatus('');return;}
  setData(empty);setStatus('Searching…');
  const controller=new AbortController(),timer=setTimeout(async()=>{
   try{const response=await fetch('/api/search?'+new URLSearchParams({q:trimmed}),{signal:controller.signal});if(!response.ok)throw Error();const result=await response.json();setData(result);setStatus('');}
   catch(error){if(error.name!=='AbortError')setStatus('Search is unavailable. Please try again.');}
  },250);
  return()=>{clearTimeout(timer);controller.abort();};
 },[trimmed,initialQuery,initialData]);
 const total=(data.writers?.length||0)+(data.plays?.length||0)+(data.readers?.length||0)+(data.results?.length||0);
 return <div className={styles.panel}>
  <form action="/search" method="get" role="search" className={styles.form}>
   <label className={styles.label} htmlFor={id}>Search Left Unsaid</label>
   <div className={styles.inputRow}><input id={id} ref={inputRef} type="search" name="q" placeholder="Writers, titles, passages or readers…" value={query} onChange={event=>setQuery(event.target.value)} maxLength={120} autoComplete="off" aria-describedby={id+'-status'}/><button type="submit" aria-label="Show all search results">↗</button></div>
  </form>
  <p id={id+'-status'} className={styles.status} role="status" aria-live="polite">{status||(!trimmed?'Find a writer, a work, a passage or someone in the margins.':trimmed.length<2?'Enter at least two characters.':!total?'No matches. Try a name, title or a few words from a line.':'')}</p>
  <Matches data={data} compact={compact}/>
  {data.communityUnavailable&&<p className={styles.status}>Community results are temporarily unavailable.</p>}
  {compact&&trimmed.length>=2&&<a className={styles.allResults} href={searchHref(trimmed)}>All results for “{trimmed}” <span aria-hidden="true">↗</span></a>}
 </div>;
}

export default function GlobalSearch(){
 const dialog=useRef(null),trigger=useRef(null),titleId=useId();
 const [opened,setOpened]=useState(false);
 function open(){if(dialog.current?.open)return;dialog.current.showModal();setOpened(true);}
 function close(){dialog.current?.close();}
 return <>
  <button ref={trigger} className={styles.trigger} type="button" onClick={open} aria-haspopup="dialog" aria-label="Search Left Unsaid" title="Search">
   <svg width="19" height="19" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><circle cx="9" cy="9" r="6"/><path d="m13.5 13.5 6 6"/></svg>
  </button>
  <dialog ref={dialog} className={styles.dialog} aria-labelledby={titleId}
   onClose={()=>{setOpened(false);trigger.current?.focus();}}
   onClick={event=>{if(event.target===event.currentTarget)close();}}
   onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();close();}}}>
   <div className={styles.dialogInner}><div className={styles.heading}><h2 id={titleId}>Search</h2><button className={styles.close} type="button" aria-label="Close search" onClick={close}>×</button></div>{opened&&<SearchPanel compact inputRef={focusInput}/>}</div>
  </dialog>
 </>;
}

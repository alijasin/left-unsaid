'use client';
import PassageSearch from './passage-search.jsx';
import GlobalSearch from './global-search.jsx';
import PlayStatistics from './play-statistics.jsx';
import { useEffect,useState } from 'react';
import { sortPlays,compositionDate } from '../public/library-browsing.js';
import { useReading } from './reading-provider.jsx';
import { readingGroups,continueReading,readingHref } from '../public/reading-model.js';
import SiteHeader from './site-header.jsx';
import SiteFooter from './site-footer.jsx';

export default function LibraryCatalogue({catalogue,headerLinks,authorView}) {
 const [query,setQuery]=useState(''),[recent,setRecent]=useState(null),[order,setOrder]=useState(authorView?'date':catalogue.authors.length>1?'authors':'title');
 const [statistics,setStatistics]=useState(null);
 const multipleAuthors=!authorView&&catalogue.authors.length>1;
 const showPlays=Boolean(authorView||order!=='authors'||query.trim());
 useEffect(()=>{
  try{
   const preference=localStorage.getItem(authorView?'margin-author-work-order':'margin-library-order')??localStorage.getItem('margin-library-order');
   if((authorView?['date','title']:multipleAuthors?['authors','title']:['title']).includes(preference))setOrder(preference);
  }catch{}
 },[authorView,multipleAuthors]);
 useEffect(()=>{
  if(!showPlays||statistics)return;
  const controller=new AbortController();
  fetch('/api/play-statistics',{signal:controller.signal}).then(response=>response.ok?response.json():null).then(data=>{if(data?.plays&&!controller.signal.aborted)setStatistics(data);}).catch(()=>{});
  return()=>controller.abort();
 },[showPlays,statistics]);
 const {rows,loading,userId}=useReading(),groups=readingGroups(rows,catalogue),continuing=groups.find(group=>continueReading(group.play,rows));
 const destination=continuing&&continueReading(continuing.play,rows),continueTitle=continuing?.play.title||(!userId&&!loading&&!rows.length&&recent?.title),continueUrl=destination?readingHref(destination):recent?'/plays/'+recent.slug:null;
 useEffect(()=>{
  setRecent(null);
  try{const draft=JSON.parse(sessionStorage.getItem('margin-annotation-draft')||'null');if(draft?.anchor?.scene){const slug=draft.anchor.play||'the-merchant-of-venice';if(catalogue.plays.some(p=>p.slug===slug)&&/^[a-z0-9-]+$/.test(draft.anchor.scene)){location.replace('/plays/'+slug+'#'+draft.anchor.scene);return;}}}catch{}
  if(/^#\d-[a-z0-9-]+$/i.test(location.hash)){location.replace('/plays/the-merchant-of-venice'+location.hash);return;}
  try{
   const saved=!userId&&!localStorage.getItem('margin-progress-accounts-used')&&JSON.parse(localStorage.getItem('margin-last-play')||'null');
   const play=catalogue.plays.find(p=>p.slug===saved?.slug);
   if(play)setRecent(play);else if(!userId&&!localStorage.getItem('margin-progress-accounts-used')&&localStorage.getItem('margin-merchant-reading-v2'))setRecent(catalogue.plays.find(p=>p.slug==='the-merchant-of-venice'));
  }catch{}
 },[catalogue,userId]);
 function changeOrder(value){
  setOrder(value);
  try{localStorage.setItem(authorView?'margin-author-work-order':'margin-library-order',value);}catch{}
 }
 const workType=authorView&&catalogue.plays.every(play=>play.genre==='Novel')?'novel':'work';
 const soleAuthor=catalogue.authors.length===1?catalogue.authors[0]:null;
 const normal=s=>s.toLowerCase().replace(/[’']/g,'');
 const words=normal(query.trim()).split(/\s+/).filter(Boolean);
 const plays=sortPlays(catalogue.plays.filter(play=>words.every(word=>normal(play.title+' '+play.genre+' '+play.author).includes(word))),order==='date'?'timeline':'title');
 function renderWork(play){
  return <a className="play-card" href={'/plays/'+play.slug} key={play.slug}>
   <div className="play-card-content"><div className="play-card-top"><span>{!authorView?play.author+' · ':''}{play.genre}<span className="card-date"> · {compositionDate(play)}</span></span><span aria-hidden="true">↗</span></div><h3>{play.title}</h3><p>{play.description}</p>{play.coauthor&&<small>With {play.coauthor}</small>}<PlayStatistics play={play} statistics={statistics?.plays[play.slug]}/></div>
  </a>;
 }
 function workCount(author){
  const count=catalogue.plays.filter(play=>play.authorId===author.id).length;
  return `${count} ${count===1?'work':'works'}`;
 }
 return <div className={'collection-page'+(!authorView?' library-home':'')}><SiteHeader strap="Read between the lines." navLabel="Site navigation"><GlobalSearch/>{headerLinks}</SiteHeader>
 <main className="collection-main">
  <section className="collection-intro"><span className="eyebrow">A LIBRARY FOR THE CURIOUS</span><h1>{authorView?authorView.name:<>Good words.<br/><em>Room for yours.</em></>}</h1><div className="collection-intro-bottom"><>{authorView&&<p>{authorView.bio}</p>}</>{continueTitle&&<a className="continue-play" href={continueUrl}>Continue {continueTitle} <span aria-hidden="true">↗</span></a>}</div>{authorView?.starts?.length>1&&<div className={authorView.starts.length===4?'author-starts author-starts-four':'author-starts'}>
   <span className="eyebrow">START HERE</span>
   {authorView.starts.map(item=><a key={item.slug} href={'/plays/'+item.slug}><strong>{catalogue.plays.find(p=>p.slug===item.slug)?.title}</strong><span>{item.reason}</span></a>)}
  </div>}</section>
  <section className="collection-shelf" aria-labelledby="author-heading">
   <div className="shelf-heading"><div><span className="eyebrow">{soleAuthor?.years||'THE COLLECTION'}</span><h2 id="author-heading">{authorView?(workType==='novel'?'The novels':'The works'):soleAuthor?<a href={'/authors/'+soleAuthor.id}>{soleAuthor.name}</a>:(showPlays?'The works':'The authors')}</h2><p>{catalogue.plays.length} complete {workType}{catalogue.plays.length===1?'':'s'}{!authorView&&catalogue.authors.length>1?' · '+catalogue.authors.length+' authors':''}</p></div><label className="shelf-search"><span className="sr-only">Search the library</span><input type="search" placeholder="Find a work, passage or note…" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')setQuery('');}} /></label></div>
   {catalogue.plays.length>1&&<div className="shelf-toolbar"><p className="shelf-results" role="status" aria-live="polite">{query?`${plays.length} ${workType}${plays.length===1?'':'s'} found`:''}</p><div className="shelf-order" role="group" aria-label="Library view">{multipleAuthors&&<button type="button" aria-pressed={order==='authors'} onClick={()=>changeOrder('authors')}>Authors</button>}{authorView&&<button type="button" aria-pressed={order==='date'} onClick={()=>changeOrder('date')}>By date</button>}<button type="button" aria-pressed={order==='title'} onClick={()=>changeOrder('title')}>A–Z</button></div></div>}
   {!showPlays?<div className="author-grid">{catalogue.authors.map(author=><a className="author-card" href={'/authors/'+author.id} key={author.id}>
    <small>{author.years}</small><h3>{author.name}</h3><p>{workCount(author)} <span aria-hidden="true">↗</span></p>
   </a>)}</div>:<section className="author-shelf">
    {plays.some(play=>statistics?.plays[play.slug]?.readingVisits>0)&&<p className="play-statistics-window">Reading visits · last {statistics.days} days</p>}
    <div className={authorView?'author-work-grid':order==='title'?'play-grid catalogue-az':'play-grid'}>{plays.map(renderWork)}</div>
   </section>}
   {authorView&&order==='date'&&plays.length>1&&<p className="chronology-note">Dates are approximate and refer to composition, publication or first performance.{soleAuthor?.chronologySource&&<> <a href={soleAuthor.chronologySource} target="_blank" rel="noreferrer">About these dates ↗</a></>}</p>}
   {!plays.length&&<p className="collection-empty">No matching titles. Passage results appear below.</p>}
   <PassageSearch query={query} author={authorView?.id}/>
  </section>
 </main>
 <SiteFooter description="A little context goes a long way."><p>Each complete text links to its source and license.</p><p>Reader contributions belong to their authors.</p></SiteFooter></div>;
}

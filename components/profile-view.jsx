'use client';
import VoteCounts from './vote-counts.jsx';
import {useEffect,useState} from 'react';
import {useAuth,useUser} from '@clerk/nextjs';
import {useReading} from './reading-provider.jsx';
import {readingGroups,readingPercent,positionPercent,continueReading,readingHref,progressKey} from '../public/reading-model.js';
import catalogue from '../public/catalogue.json';
import {BookmarkIcon} from './reader-library.jsx';
import {passageHref} from '../public/passage-url.js';
import ShareProfile from './share-profile.jsx';
import {CommentGif,GifSettings} from './comment-gifs.jsx';
async function library(method='GET',body,url='/api/library'){
 const response=await fetch(url,{method,credentials:'same-origin',cache:'no-store',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});const data=await response.json();if(!response.ok)throw Error(data.error||'Please try again.');return data;
}
function openPassage(note){try{sessionStorage.setItem('margin-open-passage',JSON.stringify(note));}catch{}location.href='/plays/'+note.play+'#'+note.scene;}
const playPercent=group=>group.percent===0&&group.amount>0?'<1':group.percent;
const date=value=>new Date(value).toLocaleDateString(undefined,{month:'short',day:'numeric'});
export function ClerkProfile(){const {isLoaded}=useAuth(),{user}=useUser();return isLoaded?<ProfileView key={user?.id||'guest'} identity={user?{name:user.fullName||user.username||'Reader',avatar:user.imageUrl}:null}/>:<main className="profile-main"><p role="status">Opening your profile…</p></main>;}

function BookmarkGroups({bookmarks,busy,onRemove}) {
 const groups = new Map();
 // The API returns newest first, so each work is ordered by its latest bookmark.
 for (const bookmark of bookmarks) {
  if (!groups.has(bookmark.play)) groups.set(bookmark.play,[]);
  groups.get(bookmark.play).push(bookmark);
 }
 return [...groups].map(([play,passages]) => (
  <section key={play} className="bookmark-work" aria-labelledby={'bookmarks-'+play}>
   <h2 id={'bookmarks-'+play}>{passages[0].playTitle}</h2>
   {passages.map(bookmark => (
    <article className="saved-passage" key={passageHref(bookmark)}>
     <a className="saved-passage-open" href={passageHref(bookmark)}>
      <span>{bookmark.sceneName}</span>
      <blockquote>{bookmark.quote}</blockquote>
      <small>Return to passage ↗</small>
     </a>
     <button className="bookmark-remove" disabled={busy} aria-label={'Remove bookmark: '+bookmark.quote} onClick={() => onRemove(bookmark)}><BookmarkIcon/> Remove</button>
    </article>
   ))}
  </section>
 ));
}

export default function ProfileView({identity=null}){
 const {rows,loading,userId,error:syncError,manual,refresh}=useReading();
 const [tab,setTab]=useState('reading'),[data,setData]=useState({bookmarks:[],helpfulVotes:0}),[libraryLoading,setLibraryLoading]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const [annotations,setAnnotations]=useState([]),[total,setTotal]=useState(0),[notesLoading,setNotesLoading]=useState(false),[editing,setEditing]=useState(null),[percent,setPercent]=useState(0),[positionDirty,setPositionDirty]=useState(false),[legacy,setLegacy]=useState(null);
 const groups=readingGroups(rows,catalogue),continueGroup=groups.find(g=>continueReading(g.play,rows)),destination=continueGroup&&continueReading(continueGroup.play,rows);
 useEffect(()=>{const select=()=>{const value=location.hash.slice(1);if(['reading','bookmarks','annotations'].includes(value))setTab(value);};select();addEventListener('hashchange',select);try{const recent=!userId&&!localStorage.getItem('margin-progress-accounts-used')&&JSON.parse(localStorage.getItem('margin-last-play')||'null');setLegacy(catalogue.plays.find(p=>p.slug===recent?.slug)||null);}catch{}return()=>removeEventListener('hashchange',select);},[userId]);
 useEffect(()=>{if(!userId)return;let alive=true;setLibraryLoading(true);library().then(value=>{if(alive)setData(value);}).catch(e=>{if(alive)setError(e.message);}).finally(()=>{if(alive)setLibraryLoading(false);});return()=>{alive=false;};},[userId]);
 useEffect(()=>{if(tab!=='annotations'||!userId)return;let alive=true;setNotesLoading(true);setError('');library('GET',undefined,'/api/library?view=annotations').then(value=>{if(alive){setAnnotations(value.annotations);setTotal(value.total);}}).catch(e=>{if(alive)setError(e.message);}).finally(()=>{if(alive)setNotesLoading(false);});return()=>{alive=false;};},[tab,userId]);
 useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(''),5000);return()=>clearTimeout(timer);},[notice]);
 function select(value){setTab(value);setError('');setNotice('');history.replaceState(null,'','#'+value);}
 async function update(play,scene,action,total){setBusy(true);setError('');try{await manual(play,scene,action,Math.round(total*percent/100));setEditing(null);setNotice('Reading updated.');}catch(e){setError(e.message);}finally{setBusy(false);}}
 async function readScene(event,play,section,selected){
  if(!selected||!positionDirty||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();if(busy)return;setBusy(true);setError('');
  try{const saved=await manual(play,section.id,'position',Math.round(section.total*percent/100));location.href=readingHref(saved);}catch(e){setError(e.message);setBusy(false);}
 }
 async function remove(bookmark){setBusy(true);setError('');try{setData(await library('PUT',{...bookmark,saved:false}));document.dispatchEvent(new Event('margin:contribution-updated'));setNotice('Bookmark removed.');}catch(e){setError(e.message);}finally{setBusy(false);}}
 async function more(){setNotesLoading(true);try{const value=await library('GET',undefined,'/api/library?view=annotations&offset='+annotations.length);setAnnotations(previous=>[...previous,...value.annotations]);setTotal(value.total);}catch(e){setError(e.message);}finally{setNotesLoading(false);}}
 return <main className="profile-main">
  <section className="profile-intro"><span className="eyebrow">YOUR OWN CORNER</span><h1>A place to return to.</h1><div className="profile-identity">{identity?.avatar&&<img src={identity.avatar} alt="" width="44" height="44" referrerPolicy="no-referrer"/>}<div><h2>{identity?.name||'Your reading'}</h2>{userId?<VoteCounts upvotes={data.helpfulVotes} downvotes={data.downvotes}/>:<p>Kept on this browser. <a href="/login?redirect_url=%2Fprofile">Sign in</a> to sync across devices.</p>}</div></div>{userId&&<ShareProfile/>}<GifSettings/></section>
  {destination?<a className="profile-continue" href={readingHref(destination)}><div><span className="eyebrow">PICK UP WHERE YOU LEFT OFF</span><h2>{continueGroup.play.title}</h2><p>{continueGroup.sections.find(s=>s.id===destination.scene)?.name} · {positionPercent(destination)}% through this scene</p></div><span className="continue-action">Continue reading ↗</span></a>:!loading&&!rows.length&&legacy?<a className="profile-continue" href={'/plays/'+legacy.slug}><div><span className="eyebrow">SAVED ON THIS BROWSER</span><h2>{legacy.title}</h2></div><span className="continue-action">Continue reading ↗</span></a>:null}
  <div className="profile-tabs" role="group" aria-label="Your profile sections">{[['reading','Reading'],['bookmarks','Bookmarks'],['annotations','Annotations']].map(([value,label])=><button key={value} aria-pressed={tab===value} onClick={()=>select(value)}>{label}</button>)}</div>
  {error&&<p className="profile-message" role="alert">{error}</p>}{notice&&<p className="profile-message" role="status">{notice}</p>}
  {tab==='reading'?<section aria-label="Your reading progress">
   {loading&&<p className="profile-muted" role="status">Finding your place…</p>}
   {syncError&&<p className="profile-message" role="status">{syncError} <button className="text-action" onClick={refresh}>Retry sync</button></p>}
   {!loading&&!groups.length&&<div className="profile-empty"><h2>Your next good line awaits.</h2><p>Start a play. We’ll quietly keep your place here.</p><a href="/">Explore the library ↗</a></div>}
   {groups.map(group=><article className="reading-play" key={group.play.slug}><div className="reading-play-heading"><div><h2><a href={readingHref(continueReading(group.play,rows)||{play:group.play.slug,scene:group.sections[0].id})}>{group.play.title}</a></h2><p>{group.completed===group.sections.length?'Finished':playPercent(group)+'% through the play'} · {group.completed} of {group.sections.length} scenes read</p></div><span className="reading-percent">{playPercent(group)}%</span></div><div className="reading-meter" role="progressbar" aria-label={'Reading progress in '+group.play.title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={group.percent}><span style={{width:Math.max(group.percent,group.amount>0?.5:0)+'%'}}/></div>
    <details className="reading-adjust"><summary>Adjust reading</summary><div className="reading-scenes">{group.sections.map(section=>{const row=group.records.find(r=>r.scene===section.id),key=group.play.slug+':'+section.id,selected=editing===key;return <div className="reading-scene" key={section.id}><div className="reading-scene-row"><a href={readingHref(row||{play:group.play.slug,scene:section.id})} onClick={event=>readScene(event,group.play.slug,section,selected)}>{section.name}</a><span>{row?.completed?'Read':row?.lastReadAt||row?.furthest?readingPercent(row)+'%':'Unread'}</span><button className="text-action" disabled={busy} aria-expanded={selected} aria-label={'Adjust '+section.name+' in '+group.play.title} onClick={()=>{setEditing(selected?null:key);setPercent(positionPercent(row));setPositionDirty(false);setNotice('');}}>Adjust</button></div>{selected&&<div className="reading-editor"><label htmlFor={'position-'+key}>Position in this scene <strong>{percent}%</strong></label><input id={'position-'+key} type="range" min="0" max="99" value={percent} onChange={e=>{setPercent(Number(e.target.value));setPositionDirty(true);}} disabled={busy}/><div><button disabled={busy} onClick={()=>update(group.play.slug,section.id,'position',section.total)}>Save position</button><button disabled={busy} onClick={()=>update(group.play.slug,section.id,'read',section.total)}>Mark read</button><button disabled={busy} onClick={()=>update(group.play.slug,section.id,'reset',section.total)}>Mark unread</button><button className="text-action" disabled={busy} onClick={()=>setEditing(null)}>Cancel</button></div></div>}</div>;})}</div></details>
   </article>)}
   <p className="profile-footnote">Progress follows settled reading. A scene is marked read after its ending stays visible for a few seconds. You can adjust any scene above.{userId?' Your reading is private and syncs to your account.':' Guest reading stays on this browser.'}</p>
  </section>:tab==='bookmarks'?<section aria-label="Your bookmarks">{libraryLoading&&<p role="status">Opening bookmarks…</p>}{!userId?<div className="profile-empty"><h2>Keep the lines that stay with you.</h2><p><a href="/login?redirect_url=%2Fprofile%23bookmarks">Sign in</a> to save private bookmarks.</p></div>:<>{!libraryLoading&&!data.bookmarks.length&&<div className="profile-empty"><h2>No bookmarks yet.</h2><p>Use the bookmark beside a passage to save it here.</p></div>}<BookmarkGroups bookmarks={data.bookmarks} busy={busy} onRemove={remove}/></>}</section>:<section aria-label="Your annotations"><p className="profile-muted">Your annotations, newest first.</p>{!userId?<div className="profile-empty"><h2>A little insight goes a long way.</h2><p><a href="/login?redirect_url=%2Fprofile%23annotations">Sign in</a> to write annotations.</p></div>:<>{notesLoading&&<p role="status">Opening annotations…</p>}{!notesLoading&&!total&&<div className="profile-empty"><h2>Your first interpretation starts with a line.</h2><p>Use the ＋ beside a passage in any play.</p></div>}{annotations.map(note=><article className="saved-passage own-annotation" key={note.id}><div className="own-annotation-meta"><span>{note.playTitle} · {note.sceneName}</span><VoteCounts upvotes={note.upvotes} downvotes={note.downvotes}/></div>{note.status==='hidden'&&<p className="own-annotation-state">Hidden by moderation</p>}<blockquote>{note.quote}</blockquote>{note.body&&<p className="community-body">{note.body}</p>}<CommentGif gif={note.gif}/><div className="own-annotation-footer"><time dateTime={note.createdAt}>{date(note.createdAt)}</time><button className="own-passage-link" onClick={()=>openPassage(note)}>Go to passage ↗</button></div></article>)}{annotations.length<total&&<button className="community-button" disabled={notesLoading} onClick={more}>More annotations ↓</button>}</>}</section>}
 </main>;
}

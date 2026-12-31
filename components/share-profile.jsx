'use client';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import PublicReaderContent from './public-reader-content.jsx';
import styles from './public-profile.module.css';
export default function ShareProfile(){
 const [open,setOpen]=useState(false),[profile,setProfile]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[showLink,setShowLink]=useState(false),dialog=useRef(null),trigger=useRef(null);
 useEffect(()=>{if(!open)return;const controller=new AbortController();dialog.current.showModal();setProfile(null);setError('');setNotice('');setShowLink(false);
 fetch('/api/profile/public',{credentials:'same-origin',cache:'no-store',signal:controller.signal}).then(async response=>{const data=await response.json();if(!response.ok)throw Error(data.error||'Your public profile is unavailable.');return data;}).then(setProfile).catch(e=>{if(e.name!=='AbortError')setError(e.message);});return()=>controller.abort();},[open]);
 function close(){dialog.current?.close();setOpen(false);trigger.current?.focus({preventScroll:true});}
 const url=profile?new URL(profile.href,typeof location==='undefined'?'https://leftunsaid.org':location.origin).href:'';
 async function copy(){setNotice('');try{if(!navigator.clipboard)throw Error();await navigator.clipboard.writeText(url);setNotice('Link copied.');}catch{setShowLink(true);setNotice('Select and copy the link below.');}}
 return <><div className={styles.shareIntro}><p>Your public profile shares your annotations and vote counts. Bookmarks and reading history stay private.</p><button ref={trigger} className={styles.trigger} onClick={()=>setOpen(true)} aria-haspopup="dialog">Share profile</button></div>
 {open&&createPortal(<dialog ref={dialog} className={styles.dialog} aria-labelledby="share-profile-title" onCancel={event=>{event.preventDefault();close();}} onClick={event=>{if(event.target===event.currentTarget){const box=event.currentTarget.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)close();}}}>
 <div className={styles.dialogHeading}><div><span className="eyebrow">WHAT OTHERS SEE</span><h2 id="share-profile-title">Your public profile.</h2></div><button onClick={close} className={styles.close} aria-label="Close public profile preview">×</button></div>
 <div className={styles.preview}>{error?<p role="alert">{error}</p>:!profile?<p role="status">Opening your public profile…</p>:<PublicReaderContent profile={profile}/>}</div>
 {profile&&<div className={styles.shareActions}><p>Only public annotations, your name and vote counts are shared.</p><button onClick={copy}>Copy link</button>{showLink&&<><label htmlFor="public-profile-url">Public profile link</label><input id="public-profile-url" readOnly value={url} onFocus={event=>event.currentTarget.select()}/></>}{notice&&<p role="status">{notice}</p>}</div>}
 </dialog>,document.body)}</>;
}

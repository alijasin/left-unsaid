'use client';

import {useState,useSyncExternalStore} from 'react';

const preferenceKey = 'margin-comment-gifs';
const preferenceEvent = 'margin:comment-gifs';
let fallbackEnabled = true;

function gifPreference() {
 try { return localStorage.getItem(preferenceKey) !== 'off'; }
 catch { return fallbackEnabled; }
}
function subscribe(onChange) {
 function storageChanged(event) {
  if (event.key === preferenceKey || event.key === null) onChange();
 }
 window.addEventListener('storage', storageChanged);
 window.addEventListener(preferenceEvent, onChange);
 return () => {
  window.removeEventListener('storage', storageChanged);
  window.removeEventListener(preferenceEvent, onChange);
 };
}
function useGifPreference() {
 return useSyncExternalStore(subscribe, gifPreference, () => null);
}
export function GifSettings() {
 const enabled = useGifPreference();
 function toggle() {
  const next = !gifPreference();
  fallbackEnabled = next;
  try { localStorage.setItem(preferenceKey, next ? 'on' : 'off'); } catch {}
  window.dispatchEvent(new Event(preferenceEvent));
 }
 return <button type="button" className="gif-settings" role="switch" aria-checked={enabled ?? true} aria-label="Show GIFs in comments" onClick={toggle}>
  <span>GIF settings</span><span className="gif-setting-state" aria-hidden="true">{enabled === false ? 'Off' : 'On'}</span>
 </button>;
}
export function CommentGif({gif}) {
 const enabled = useGifPreference();
 if (!enabled || !gif) return null;
 return <figure className="comment-gif">
  <img src={gif.src} alt={gif.title} loading="lazy" referrerPolicy="no-referrer"/>
  <figcaption>Powered by KLIPY</figcaption>
 </figure>;
}
export function CommentGifPicker({value,onChange,disabled}) {
 const enabled = useGifPreference();
 const [query,setQuery] = useState('');
 const [results,setResults] = useState([]);
 const [notice,setNotice] = useState('');
 const [loading,setLoading] = useState(false);
 async function search() {
  if (loading || disabled || !query.trim()) return;
  setLoading(true);
  setNotice('');
  setResults([]);
  try {
   const response = await fetch('/api/community/gifs?'+new URLSearchParams({q:query}));
   const data = await response.json();
   if (!response.ok) throw Error(data.error || 'GIF search is unavailable.');
   setResults(data.gifs);
   if (!data.gifs.length) setNotice('No GIFs found.');
  } catch (error) { setNotice(error.message); }
  finally { setLoading(false); }
 }
 if (!enabled) return null;
 return <div className="comment-gif-picker">
  {value ? <><CommentGif gif={value}/><button type="button" className="community-button" disabled={disabled} onClick={() => onChange(null)}>Remove GIF</button></> :
   <details>
    <summary>Add GIF</summary>
    <div className="comment-gif-search">
     <input type="search" aria-label="Search KLIPY" placeholder="Search KLIPY" maxLength={80} value={query} onChange={event => setQuery(event.target.value)}
      onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); search(); } }}/>
     <button type="button" className="community-button" disabled={disabled || loading || !query.trim()} onClick={search}>Search</button>
    </div>
    {(loading || notice) && <p role="status">{loading ? 'Searching…' : notice}</p>}
    <div className="comment-gif-options">
     {results.map(gif => <button key={gif.id} type="button" aria-label={'Attach '+gif.title} disabled={disabled} onClick={() => onChange(gif)}>
      <img src={gif.src} alt="" loading="lazy" referrerPolicy="no-referrer"/>
     </button>)}
    </div>
    <small>Powered by KLIPY</small>
   </details>}
 </div>;
}

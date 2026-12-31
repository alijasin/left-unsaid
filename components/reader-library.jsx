'use client';
import {useEffect,useState} from 'react';
import AccountControls,{AccountSkeleton,GuestAccount} from './account-controls.jsx';
const same=(a,b)=>(a.play||'the-merchant-of-venice')===(b.play||'the-merchant-of-venice')&&a.scene===b.scene&&a.block===b.block&&a.start===b.start&&a.end===b.end;
export function BookmarkIcon(){return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg>}
async function request(signal, body) {
 const response = await fetch('/api/library', {
  signal, cache: 'no-store', credentials: 'same-origin',
  ...(body ? { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body) } : {})
 });
 if (response.status === 401) throw new Error('Your session could not be verified. Reload and try again.');
 if (response.status >= 500) throw new Error('Bookmarks are temporarily unavailable. Try again.');
 const data = await response.json();
 if (!response.ok) throw new Error(data.error || 'Could not update your bookmark. Try again.');
 return data;
}

export default function ReaderLibrary({ ready = true, userId, authEnabled = true }) {
 const [toast, setToast] = useState(null);
 const [access, setAccess] = useState({ isAdmin: false, canModerate: false });
 useEffect(() => {
  const controller = new AbortController();
  let library = null, refreshRequest = null, busy = false;
  const emit = (name, detail) => document.dispatchEvent(new CustomEvent(name, { detail }));
  const markers = () => emit('margin:bookmark-markers', library?.bookmarks ?? []);
  const notify = (message, signIn = false) => setToast({ message, signIn });
  function accept(data) {
   if (controller.signal.aborted) return;
   library = data;
   setAccess({ isAdmin: Boolean(data.isAdmin), canModerate: Boolean(data.canModerate) });
   markers();
  }
  function refresh() {
   refreshRequest ??= request(controller.signal).then(data => {
    accept(data);
    return data;
   }).finally(() => { refreshRequest = null; });
   return refreshRequest;
  }
  function refreshInBackground() {
   if (userId && !busy) refresh().catch(() => {});
  }
  async function toggle(event) {
   if (busy) return;
   if (!ready) return notify('Checking your session. Try again in a moment.');
   if (!authEnabled) return notify('Bookmarks are unavailable here.');
   if (!userId) return notify('to save private bookmarks.', true);
   const anchor = event.detail;
   const isSaved = data => data?.bookmarks.some(bookmark => same(bookmark, anchor)) ?? false;
   // Honor the state shown when clicked, even if the first read finishes afterward.
   const saved = !isSaved(library);
   busy = true;
   emit('margin:bookmark-busy', true);
   try {
    const data = await (refreshRequest ?? library ?? refresh());
    if (controller.signal.aborted) return;
    if (saved !== isSaved(data)) {
     const { play, scene, block, start, end } = anchor;
     accept(await request(controller.signal, { play, scene, block, start, end, saved }));
    }
    if (!controller.signal.aborted) notify(saved ? 'Passage bookmarked.' : 'Bookmark removed.');
   } catch (error) {
    if (!controller.signal.aborted) {
     emit('margin:request-error', { area: 'bookmark' });
     notify(error instanceof TypeError ? 'Could not reach your bookmarks. Try again.' : error.message);
    }
   } finally {
    busy = false;
    if (!controller.signal.aborted) emit('margin:bookmark-busy', false);
   }
  }
  document.addEventListener('margin:bookmark-toggle', toggle);
  document.addEventListener('margin:scene', markers);
  document.addEventListener('margin:contribution-updated', refreshInBackground);
  refreshInBackground();
  return () => {
   controller.abort();
   document.removeEventListener('margin:bookmark-toggle', toggle);
   document.removeEventListener('margin:scene', markers);
   document.removeEventListener('margin:contribution-updated', refreshInBackground);
   emit('margin:bookmark-markers', []);
   if (busy) emit('margin:bookmark-busy', false);
  };
 }, [ready, userId, authEnabled]);
 useEffect(() => {
  if (!toast) return;
  const timer = setTimeout(() => setToast(null), toast.signIn ? 8000 : 4500);
  return () => clearTimeout(timer);
 }, [toast]);
 return <>
  {!ready ? <AccountSkeleton/> : userId ? <div className="account-menu"><AccountControls {...access}/></div> : <GuestAccount/>}
  {toast && <div className="library-toast" role="status">{toast.signIn && <><a href={'/login?'+new URLSearchParams({redirect_url:location.pathname+location.search+location.hash})}>Sign in</a>{' '}</>}{toast.message}</div>}
 </>;
}

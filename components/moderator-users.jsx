'use client';
import ModeratorBadge from './moderator-badge.jsx';
import SiteHeader from './site-header.jsx';
import SiteFooter from './site-footer.jsx';
import {useEffect,useState} from 'react';
const date=value=>value?new Date(value).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'}):'—';
export default function ModeratorUsers({showActivity=false}){
 const [query,setQuery]=useState(''),[filter,setFilter]=useState(''),[page,setPage]=useState(0),[data,setData]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 useEffect(()=>{const controller=new AbortController();setLoading(true);setError('');
  fetch('/api/admin/users?'+new URLSearchParams({q:filter,page}),{cache:'no-store',credentials:'same-origin',signal:controller.signal}).then(async response=>{const value=await response.json();if(!response.ok)throw Error(response.status===401||response.status===403?'Moderator access is required.':'The user list is unavailable. Please try again.');return value;}).then(setData).catch(e=>{if(e.name!=='AbortError')setError(e.message);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});return()=>controller.abort();
 },[filter,page,retry]);
 return <div className="collection-page admin-page"><SiteHeader navLabel="Moderator tools">{showActivity&&<a href="/admin"><ModeratorBadge/> Site activity</a>}<a href="/profile">Your profile ↗</a></SiteHeader><main className="collection-main"><section className="collection-intro"><span className="eyebrow"><ModeratorBadge/> MODERATORS</span><h1>People in the margins.</h1><p>Everyone registered with Left Unsaid, including readers who haven’t published a note.</p></section>
  <div className="admin-toolbar"><form className="admin-user-search" role="search" onSubmit={event=>{event.preventDefault();setPage(0);setFilter(query.trim());}}><label htmlFor="user-query">Find a reader</label><div><input id="user-query" type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Name or username" maxLength={120}/><button type="submit">Search</button></div></form>{data&&!loading&&!error&&<span className="admin-user-total">{data.total} {filter?'matching ':''}{data.total===1?'reader':'readers'}</span>}</div>
  {loading?<p role="status">Loading readers…</p>:error?<p role="alert">{error} <button className="text-action" onClick={()=>setRetry(value=>value+1)}>Retry</button></p>:data&&<section className="admin-section" aria-label="Registered users">{!data.users.length?<p>{filter?'No readers match this search.':'No registered readers yet.'}</p>:<div className="admin-table-wrap"><table><thead><tr><th scope="col">Reader</th><th scope="col">Role</th><th scope="col">Joined</th><th scope="col">Last sign-in</th><th scope="col">Annotations</th><th scope="col">Status</th></tr></thead><tbody>{data.users.map(user=><tr key={user.id}><th scope="row">{user.href?<a href={user.href}>{user.name} ↗</a>:user.name}</th><td>{user.role}</td><td>{date(user.joinedAt)}</td><td>{date(user.lastSignInAt)}</td><td>{user.annotations}{user.hidden>0&&<small className="admin-hidden-notes"> · {user.hidden} hidden</small>}</td><td>{user.status}</td></tr>)}</tbody></table></div>}
   {data.total>data.limit&&<nav className="admin-pagination" aria-label="User pages"><button disabled={!page} onClick={()=>setPage(value=>value-1)}>← Previous</button><span>Page {page+1} of {Math.ceil(data.total/data.limit)}</span><button disabled={(page+1)*data.limit>=data.total} onClick={()=>setPage(value=>value+1)}>Next →</button></nav>}
  </section>}
  <p className="admin-note">Moderator access only. Private reading history and bookmarks stay private.</p>
 </main><SiteFooter description="Private tools for site moderators."/></div>;
}

'use client';
import {useEffect,useRef} from 'react';
import {useClerk,useUser} from '@clerk/nextjs';
import ReadingTheme from './reading-theme.jsx';
import {GifSettings} from './comment-gifs.jsx';
import ModeratorBadge from './moderator-badge.jsx';
import SupportLink from './support-link.jsx';
function MenuChevron(){return <svg className="account-chevron" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>;}
export function AccountSkeleton(){return <span className="account-menu account-skeleton" role="status"><span className="account-identity"><span className="account-avatar"/><span className="account-name">Loading…</span></span><span className="account-placeholder-chevron" aria-hidden="true"><MenuChevron/></span></span>;}
function AccountPopover({name='Your reading',imageUrl,manage,logout,guest=false,isAdmin=false,canModerate=false}){
 const root=useRef(null);
 useEffect(()=>{const outside=event=>{if(root.current&&!root.current.contains(event.target))root.current.open=false;},escape=event=>{if(event.key==='Escape'&&root.current?.open){root.current.open=false;root.current.querySelector('summary').focus();}};document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};},[]);
 const close=()=>{if(root.current)root.current.open=false;};
 const identity=<>{guest?<img className="account-avatar" src="/icon.svg" width="32" height="32" alt=""/>:imageUrl?<img className="account-avatar" src={imageUrl} width="32" height="32" alt=""/>:<span className="account-avatar account-initial" aria-hidden="true">{name.slice(0,1)}</span>}<span className="account-name">{name}</span></>;
 return <div className="account-controls">
  {!guest&&<a className="account-identity" href="/profile" aria-label="My profile">{identity}</a>}
  <details ref={root} className={'account-dropdown'+(guest?' is-guest':'')}>
   <summary aria-label={guest?'Your reading, open account menu':'Open account menu'}>{guest&&<span className="account-identity">{identity}</span>}<MenuChevron/></summary>
   <div className="account-popover">
    <div className="account-popover-head"><span className="eyebrow">YOUR CORNER</span><ReadingTheme/></div>
    {guest?<a href="/login">Sign in</a>:<a href="/profile">My profile</a>}
    <GifSettings/><a href="/readers">Annotators</a>
    {manage&&<button onClick={()=>{close();manage();}}>Manage account</button>}
    {logout&&<SupportLink label="Support the library"/>}
    {logout&&<button onClick={()=>{close();logout();}}>Log out</button>}
    {(isAdmin||canModerate)&&<div className="moderator-menu">{canModerate&&<><a href="/admin/users"><ModeratorBadge/> Registered users</a><a href="/admin/reports"><ModeratorBadge/> Reports</a></>}{isAdmin&&<a href="/admin"><ModeratorBadge/> Site stats</a>}</div>}
   </div>
  </details>
 </div>;
}
export function GuestAccount(){return <AccountPopover guest/>;}
export default function AccountControls({isAdmin=false,canModerate=false}){const {user,isLoaded}=useUser(),clerk=useClerk();if(!isLoaded||!user)return <AccountSkeleton/>;return <AccountPopover name={user.fullName||user.username||'Reader'} imageUrl={user.imageUrl} manage={()=>clerk.openUserProfile()} logout={()=>clerk.signOut({redirectUrl:'/'})} isAdmin={isAdmin} canModerate={canModerate}/>;}

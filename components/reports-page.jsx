'use client';
import {useEffect,useState} from 'react';
import ModerationReports from './moderation-reports.jsx';
import ModeratorBadge from './moderator-badge.jsx';
import SiteHeader from './site-header.jsx';
import SiteFooter from './site-footer.jsx';
export default function ReportsPage(){
 const [data,setData]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[version,setVersion]=useState(0);
 useEffect(()=>{const controller=new AbortController();fetch('/api/moderation',{cache:'no-store',signal:controller.signal}).then(async r=>{if(!r.ok)throw Error('Reports are unavailable.');return r.json();}).then(setData).catch(e=>{if(e.name!=='AbortError')setError(e.message);});return()=>controller.abort();},[version]);
 async function moderate(id,action){if(busy)return;setBusy(true);setError('');try{const response=await fetch('/api/moderation/'+id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({action})});if(!response.ok)throw Error('The report could not be updated.');setVersion(value=>value+1);}catch(e){setError(e.message);}finally{setBusy(false);}}
 return <div className="collection-page admin-page"><SiteHeader navLabel="Moderator tools"><a href="/admin/users"><ModeratorBadge/> Registered users</a><a href="/profile">My profile</a></SiteHeader><main className="collection-main"><section className="collection-intro"><span className="eyebrow"><ModeratorBadge/> MODERATORS</span><h1>Reports.</h1></section>{error&&<p role="alert">{error} <button className="text-action" onClick={()=>{setError('');setVersion(value=>value+1);}}>Retry</button></p>}{data?<ModerationReports reports={data.reports} pendingTotal={data.pendingReports} busy={busy} moderate={moderate}/>:!error&&<p role="status">Opening reports…</p>}</main><SiteFooter description="Private tools for site moderators."/></div>;
}

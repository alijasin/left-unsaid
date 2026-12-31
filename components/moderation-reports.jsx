'use client';
import ModeratorBadge from './moderator-badge.jsx';
import {CommentGif} from './comment-gifs.jsx';
import { useState } from 'react';
const when = value => value ? new Date(value).toLocaleString() : '';
export default function ModerationReports({ reports, busy, moderate, pendingTotal }) {
  const [tab, setTab] = useState('open');
  const items = reports.filter(item => tab === 'hidden' ? item.reason === 'hidden' : item.state === tab);
  return <div className="moderation-reports">
    <p className="moderator-status"><strong>You are a moderator.</strong> Reporter identities are visible only to moderators.</p>
    <div className="report-tabs" role="group" aria-label="Filter reports">{[['open','Pending'],['resolved','Reviewed'],['hidden','Hidden notes']].map(([value,label]) => <button key={value} aria-pressed={tab===value} onClick={()=>setTab(value)}>{label} ({value==='open'&&pendingTotal!=null?pendingTotal:reports.filter(item=>value==='hidden'?item.reason==='hidden':item.state===value).length})</button>)}</div>
    {tab==='open'&&pendingTotal>items.length&&<p className="library-muted">Showing {items.length} of {pendingTotal} pending reports. More will appear as these are reviewed.</p>}
    {!items.length && !busy && <p className="panel-empty">{tab==='open'?'No pending reports.':tab==='resolved'?'No reviewed reports yet.':'No hidden annotations.'}</p>}
    {items.map((item,index)=><article className="reader-note" key={`${item.id}-${item.reporter?.id||index}`}>
      <span className="report-summary">{item.reason} · {item.playTitle} · {item.scene} · Annotation {item.status}</span>
      {item.reporter && <div className="report-identity"><strong>Reported by {item.reporter.name}</strong><code>{item.reporter.id}</code><small>Submitted {when(item.reportedAt)}</small><span className="report-state">{item.state==='resolved'?'Reviewed':'Awaiting review'}</span></div>}
      <blockquote>{item.quote}</blockquote><p className="report-author">Annotation by {item.author}</p>{item.body&&<p className="community-body">{item.body}</p>}<CommentGif gif={item.gif}/>
      {item.details && <p className="report-details"><strong>Reporter’s reason:</strong> {item.details}</p>}
      {item.reviewedAt && <p className="report-review">Reviewed {when(item.reviewedAt)}<br/>By <code>{item.reviewedBy}</code></p>}
      <div className="community-actions">{item.status!=='deleted' && <button disabled={busy} onClick={()=>moderate(item.id,item.status==='hidden'?'restore':'hide')}><ModeratorBadge/>{item.status==='hidden'?'Restore annotation':'Hide annotation'}</button>}{item.state==='open' && <button disabled={busy} onClick={()=>moderate(item.id,'dismiss')}><ModeratorBadge/>Dismiss reports</button>}</div>
    </article>)}
  </div>;
}

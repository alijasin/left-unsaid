import {isAIReferral} from './traffic-dimensions.js';
import {createHmac} from 'node:crypto';
import {isIP} from 'node:net';
import {catalogue} from '../catalogue.mjs';
import {CommunityError} from './community-validation.js';
import {isSiteAdmin} from './admin-policy.js';
const digest=(key,purpose,value)=>createHmac('sha256',key).update(purpose+'\0'+value).digest('hex');
export function activityIdentity(headers,userId,env=process.env,now=new Date()){
 const key=env.MARGIN_ANALYTICS_SECRET||env.CLERK_SECRET_KEY;if(!key)return null;
 const agent=(headers.get('user-agent')||'').slice(0,512);if(!agent||/bot|crawler|spider|preview|headless/i.test(agent))return null;
 // Only Vercel's overwritten client-IP header is trusted. No arbitrary forwarded headers locally.
 const raw=env.VERCEL==='1'?headers.get('x-real-ip'):'127.0.0.1';if(!isIP(raw||''))return null;
 const day=now.toISOString().slice(0,10);
 return {day,visitor:digest(key,'daily-visitor',day+'\0'+raw+'\0'+agent),network:digest(key,'daily-network',day+'\0'+raw),account:userId?digest(key,'account',userId):null,admin:isSiteAdmin(userId,env)};
}
export function validateActivity(input){
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.id||''))throw new CommunityError('Invalid event.');
 if(!['page','reading','save_error'].includes(input.kind))throw new CommunityError('Invalid event.');
 const play=input.play||null;if(play&&!catalogue.some(p=>p.slug===play))throw new CommunityError('Unknown play.');
 if(!['library','author','reader','profile','annotation','bookmark','progress'].includes(input.area))throw new CommunityError('Unknown area.');
 if(input.kind==='reading'&&(!play||input.area!=='reader'))throw new CommunityError('Unknown reading.');
 if(input.kind==='save_error'&&!['annotation','bookmark','progress'].includes(input.area))throw new CommunityError('Unknown save.');
 return {id:input.id,kind:input.kind,area:input.area,play};
}
export async function recordActivity(db,identity,event){
 await db.query("DELETE FROM community_rate_limits WHERE action='activity' AND window_start < $1",[new Date(Date.parse(identity.day)-29*86400000)]);
 await db.query('DELETE FROM site_activity WHERE day < $1',[new Date(Date.parse(identity.day)-29*86400000).toISOString().slice(0,10)]);
 await db.query('INSERT INTO site_activity(event_id,day,visitor_hash,network_hash,account_hash,is_admin,kind,area,play_slug,traffic_source,device_type) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT(event_id) DO NOTHING',[event.id,identity.day,identity.visitor,identity.network,identity.account,identity.admin,event.kind,event.area,event.play,event.traffic?.source??null,event.traffic?.device??null]);
}
export function summarizeActivity(rows,{days=7,includeOwn=false,now=new Date(),workLimit=10}={}){
 const today=now.toISOString().slice(0,10),start=new Date(Date.parse(today)-(days-1)*86400000).toISOString().slice(0,10),eligible=rows.filter(r=>r.day>=start&&r.day<=today&&(includeOwn||!r.is_admin));
 const daily=Array.from({length:days},(_,i)=>{const day=new Date(Date.parse(start)+i*86400000).toISOString().slice(0,10),dayRows=eligible.filter(r=>r.day===day),visits=dayRows.filter(r=>r.kind==='page'||r.kind==='reading'),readers=dayRows.filter(r=>r.kind==='reading');return {day,visitors:new Set(visits.map(r=>r.visitor_hash)).size,networks:new Set(visits.map(r=>r.network_hash)).size,activeAccounts:new Set(readers.map(r=>r.account_hash).filter(Boolean)).size,views:dayRows.filter(r=>r.kind==='page').length,failures:dayRows.filter(r=>r.kind==='save_error').length};});
 const activeAccounts=new Set(eligible.filter(r=>r.kind==='reading').map(r=>r.account_hash).filter(Boolean)).size;
 const works=catalogue.map(p=>{const visits=eligible.filter(r=>r.play_slug===p.slug);return {slug:p.slug,title:p.title,views:visits.filter(r=>r.kind==='page').length,readerDays:new Set(visits.filter(r=>r.kind==='reading').map(r=>r.day+':'+r.visitor_hash)).size};}).filter(p=>p.views||p.readerDays).sort((a,b)=>b.readerDays-a.readerDays||b.views-a.views).slice(0,workLimit);
 const pages=eligible.filter(r=>r.kind==='page');
 const group=(key,fallback)=>Object.entries(pages.reduce((counts,row)=>{const label=row[key]||fallback;counts[label]=(counts[label]||0)+1;return counts;},{})).sort((a,b)=>b[1]-a[1]).map(([label,views])=>({label,views}));
 const landingPages=Object.entries(pages.filter(r=>r.traffic_source&&r.traffic_source!=='Internal').reduce((counts,row)=>{const label=row.play_slug||row.area;counts[label]=(counts[label]||0)+1;return counts;},{})).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([label,views])=>({label,views}));
 const accountDays=new Map();
 for(const row of eligible.filter(r=>r.kind==='reading'&&r.account_hash)){if(!accountDays.has(row.account_hash))accountDays.set(row.account_hash,new Set());accountDays.get(row.account_hash).add(row.day);}
 const returningAccounts=[...accountDays.values()].filter(days=>days.size>1).length;
 const sources=group('traffic_source','Unknown'),aiSources=sources.filter(s=>isAIReferral(s.label));
 return {aiReferrals:{views:aiSources.reduce((sum,s)=>sum+s.views,0),sources:aiSources},sources,devices:group('device_type','Unknown'),landingPages,returningAccounts,daily,activeAccounts,visitorDays:daily.reduce((n,d)=>n+d.visitors,0),views:daily.reduce((n,d)=>n+d.views,0),failures:daily.reduce((n,d)=>n+d.failures,0),works,firstRecorded:rows.map(r=>r.day).sort()[0]||null};
}

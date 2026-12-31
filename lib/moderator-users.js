import {CommunityError,isModerator,hasModeratorRole} from './community-validation.js';

export function userListOptions(params){
 const raw=params.get('page')||'0',query=(params.get('q')||'').trim();
 if(!/^\d+$/.test(raw)||!Number.isSafeInteger(Number(raw))||Number(raw)>4000||query.length>120)throw new CommunityError('Choose a valid user page.');
 return {page:Number(raw),query,limit:25};
}

// The guard lives here as well as in the route, before either provider or database access.
export async function listModeratorUsers({viewer,users,withDatabase,options,env=process.env}){
 if(!viewer?.userId)throw new CommunityError('Sign in to continue.',401);
 if(!viewer.canModerate)throw new CommunityError('Moderator access is required.',403);
 const {page,query,limit}=options;
 const {data,totalCount}=await users.getUserList({limit,offset:page*limit,orderBy:'-created_at',...(query?{query}:{})});
 const ids=data.map(user=>user.id),stats=new Map();
 if(ids.length)await withDatabase(async db=>{
  const placeholders=ids.map((_,index)=>'$'+(index+1)).join(',');
  const notes=await db.query(`SELECT author_id,
   SUM(CASE WHEN status='visible' THEN 1 ELSE 0 END) AS visible,
   SUM(CASE WHEN status='hidden' THEN 1 ELSE 0 END) AS hidden
   FROM community_annotations WHERE author_id IN (${placeholders}) AND status<>'deleted' GROUP BY author_id`,ids);
  const profiles=await db.query(`SELECT user_id,public_id FROM public_reader_profiles WHERE user_id IN (${placeholders})`,ids);
  for(const row of notes.rows)stats.set(row.author_id,{annotations:Number(row.visible),hidden:Number(row.hidden)});
  for(const row of profiles.rows)stats.set(row.user_id,{...stats.get(row.user_id),href:'/readers/'+row.public_id});
 });
 const date=value=>typeof value==='number'&&Number.isFinite(value)?new Date(value).toISOString():null;
 return {total:Number(totalCount),page,limit,query,users:data.map(user=>({
  id:user.id,name:user.username||[user.firstName,user.lastName].filter(Boolean).join(' ')||'Reader',
  role:isModerator(user.id,env)||hasModeratorRole(user)?'Moderator':'Reader',
  joinedAt:date(user.createdAt),lastSignInAt:date(user.lastSignInAt),
  status:user.banned?'Banned':user.locked?'Locked':'Active',
  annotations:stats.get(user.id)?.annotations||0,hidden:stats.get(user.id)?.hidden||0,
  href:stats.get(user.id)?.href||null
 }))};
}

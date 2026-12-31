import {randomUUID} from 'node:crypto';
import {sourceLines} from '../public/annotation-anchors.js';
import {presentationFor} from '../public/reading-presentation.js';
import {sceneLabel} from '../public/reading-model.js';
import {CommunityError} from './community-validation.js';
import {getPlay} from './play-catalogue.js';
import {receivedVotes,voteCountsSQL} from './vote-counts.js';
import {EDITORIAL_USER,EDITORIAL_ABOUT} from './editorial-identity.js';

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isPublicProfileId(value){return typeof value==='string'&&uuid.test(value);}

export async function publicProfileDirectory(db,{page=0}={}){
 if(!Number.isInteger(page)||page<0||page>5000)throw new CommunityError('Choose a valid page.');
 const limit=20,count=await db.query("SELECT COUNT(DISTINCT author_id) AS total FROM community_annotations WHERE status='visible'");
 const {rows}=await db.query("SELECT author_id,MAX(created_at) AS latest FROM community_annotations WHERE status='visible' GROUP BY author_id ORDER BY latest DESC,author_id LIMIT $1 OFFSET $2",[limit,page*limit]);
 const readers=[];
 for(const row of rows){const id=await ensurePublicProfile(db,row.author_id),profile=await publicContributions(db,row.author_id,{limit:1});readers.push({id,href:'/readers/'+id,name:profile.name,total:profile.total,upvotes:profile.helpfulVotes,downvotes:profile.downvotes});}
 return {readers,total:Number(count.rows[0].total),page,limit};
}

export async function ensurePublicProfile(db,userId){
 if(typeof userId!=='string'||!userId)throw new CommunityError('Sign in to view your public profile.',401);
 await db.query('INSERT INTO public_reader_profiles(user_id,public_id) VALUES($1,$2) ON CONFLICT(user_id) DO NOTHING',[userId,randomUUID()]);
 const {rows}=await db.query('SELECT public_id FROM public_reader_profiles WHERE user_id=$1',[userId]);
 return String(rows[0].public_id);
}

function publicPassage(row,{bodies=false}={}){
 const play=getPlay(row.play_slug),scene=play?.scenes.find(s=>s.id===row.scene),block=scene?.blocks[row.block_index];
 if(!block)return null;
 const units=sourceLines(block.text,block.verse).filter(line=>line.start<row.end_offset&&line.end>row.start_offset),start=units[0]?.line||1,end=units.at(-1)?.line||start,unit=block.verse?'Line':'Passage';
 const passage=[presentationFor(play,scene,row.block_index).speaker,unit+(end>start?'s':'')+' '+start+(end>start?'–'+end:'')].filter(Boolean).join(' · '),quote=row.quote.replace(/\s+/g,' ');
 const excerpt=quote.length>150?quote.slice(0,147).replace(/\s+\S*$/,'')+'…':quote;
 return {id:row.id,play:row.play_slug,title:play.title,passage,scene:row.scene,sceneName:sceneLabel(scene),block:row.block_index,start:row.start_offset,end:row.end_offset,createdAt:row.created_at,excerpt,upvotes:Number(row.upvotes||0),downvotes:Number(row.downvotes||0),...(bodies?{quote:row.quote,body:row.body,...(row.gif?{gif:row.gif}:{})}:{} )};
}

// Every query here is scoped to visible annotations. Private library tables are
// deliberately absent, and private author IDs never enter the returned DTO.
export async function publicContributions(db,userId,{offset=0,limit=20,bodies=false,viewerId=null}={}){
 if(!Number.isInteger(offset)||offset<0||offset>100000||!Number.isInteger(limit)||limit<1||limit>50)throw new CommunityError('Choose a valid annotation page.');
 const latest=await db.query("SELECT author_name FROM community_annotations WHERE author_id=$1 AND status='visible' ORDER BY created_at DESC,id DESC LIMIT 1",[userId]);
 const count=await db.query("SELECT COUNT(*) AS total FROM community_annotations WHERE author_id=$1 AND status='visible'",[userId]);
 const votes=await receivedVotes(db,userId);
 const notes=await db.query(`SELECT a.id,a.play_slug,a.scene,a.block_index,a.start_offset,a.end_offset,a.quote,a.body,a.gif,a.created_at,v.upvotes,v.downvotes,mine.value AS vote
  FROM community_annotations a LEFT JOIN (${voteCountsSQL}) v ON v.annotation_id=a.id
  LEFT JOIN community_votes mine ON mine.annotation_id=a.id AND mine.user_id=$4
  WHERE a.author_id=$1 AND a.status='visible' ORDER BY a.created_at DESC,a.id DESC LIMIT $2 OFFSET $3`,[userId,limit,offset,viewerId]);
 const annotations=notes.rows.flatMap(row=>{
  const passage=publicPassage(row,{bodies});
  if(!passage)return [];
  return [viewerId?{...passage,vote:Number(row.vote||0)}:passage];
 });
 return {...(userId===EDITORIAL_USER?{about:EDITORIAL_ABOUT}:{}),name:latest.rows[0]?.author_name||'Reader',total:Number(count.rows[0].total),...votes,annotations,offset,limit};
}

export async function ownPublicProfile(db,userId){
 const id=await ensurePublicProfile(db,userId);
 return {id,href:'/readers/'+id,...await publicContributions(db,userId,{bodies:true})};
}

export async function readPublicProfile(db,id,{offset=0,viewerId=null}={}){
 if(!isPublicProfileId(id))throw new CommunityError('This reader profile is unavailable.',404);
 const {rows}=await db.query('SELECT user_id FROM public_reader_profiles WHERE public_id=$1',[id]);
 if(!rows[0])throw new CommunityError('This reader profile is unavailable.',404);
 const authorId=rows[0].user_id;
 return {id,href:'/readers/'+id,...await publicContributions(db,authorId,{offset,bodies:true,viewerId}),...(viewerId?{own:viewerId===authorId}:{})};
}

export async function findPublicReaders(db,{query,limit=8}={}){
 if(typeof query!=='string'||query.trim().length<2||query.length>200)return [];
 query=query.trim();limit=Number.isInteger(limit)?Math.min(20,Math.max(1,limit)):8;
 const needle=query.toLocaleLowerCase();
 const {rows}=await db.query("SELECT author_id,author_name,MAX(created_at) AS last_note FROM community_annotations WHERE status='visible' AND strpos(lower(author_name),$1)>0 GROUP BY author_id,author_name ORDER BY last_note DESC LIMIT 64",[needle]);
 const candidates=[],seen=new Set();
 for(const row of rows){
  if(seen.has(row.author_id))continue;seen.add(row.author_id);
  const latest=await db.query("SELECT author_name FROM community_annotations WHERE author_id=$1 AND status='visible' ORDER BY created_at DESC,id DESC LIMIT 1",[row.author_id]);
  const name=latest.rows[0]?.author_name;
  if(name&&name.toLocaleLowerCase().includes(needle))candidates.push({userId:row.author_id,name});
 }
 candidates.sort((a,b)=>Number(b.name.toLocaleLowerCase()===needle)-Number(a.name.toLocaleLowerCase()===needle)||Number(b.name.toLocaleLowerCase().startsWith(needle))-Number(a.name.toLocaleLowerCase().startsWith(needle))||a.name.localeCompare(b.name));
 const readers=[];
 for(const row of candidates.slice(0,limit)){
  const id=await ensurePublicProfile(db,row.userId),profile=await publicContributions(db,row.userId,{limit:1});
  readers.push({id,name:profile.name,annotations:profile.total,helpfulVotes:profile.helpfulVotes,href:'/readers/'+id});
 }
 return readers;
}

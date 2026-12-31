import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {newDb} from 'pg-mem';
import {ensurePublicProfile,ownPublicProfile,readPublicProfile,findPublicReaders,isPublicProfileId,publicProfileDirectory} from '../lib/public-profile.js';
import {publicReader,searchPublicReaders} from '../lib/public-reader.js';
import {createAnnotation,voteAnnotation,moderateAnnotation,deleteAnnotation,reportAnnotation} from '../lib/community-store.js';
import {saveBookmark} from '../lib/reader-library.js';
import {listOwnAnnotations,readLibrary} from '../lib/reader-library.js';
import {validateAnnotation} from '../lib/community-validation.js';

const source={scene:'1-1',block:1,start:0,end:12,body:'A public reading of Antonio’s opening words.'};
async function database(){
 const memory=newDb();memory.public.registerFunction({name:'strpos',args:['text','text'],returns:'integer',implementation:(text,needle)=>text.indexOf(needle)+1});memory.public.registerFunction({name:'char_length',args:['text'],returns:'integer',implementation:value=>[...value].length});
 for(const file of ['002-community.sql','003-community-trust.sql','004-reader-library.sql','005-play-library.sql','006-reading-progress.sql','008-public-profiles.sql','009-comment-gifs.sql'])memory.public.none(fs.readFileSync('db/'+file,'utf8'));
 const {Client}=memory.adapters.createPg(),db=new Client();await db.connect();return db;
}
const forbidden=['user_id','author_id','email','avatar','bookmarks','progress','reports','lastReadAt','canModerate'];

test('public annotator directory exposes published contributors only, never the registered-user directory',async()=>{
 const db=await database();try{
  await createAnnotation(db,'private-author','Published Reader',validateAnnotation(source));
  const hidden=await createAnnotation(db,'private-hidden','Hidden Name',validateAnnotation(source));await moderateAnnotation(db,hidden.id,'mod','hide');
  await ensurePublicProfile(db,'private-unpublished-account');
  const directory=await publicProfileDirectory(db);assert.equal(directory.total,1);assert.equal(directory.readers[0].name,'Published Reader');assert.match(directory.readers[0].href,/^\/readers\/[a-f0-9-]+$/);
  const payload=JSON.stringify(directory);for(const token of ['private-author','private-hidden','private-unpublished-account','Hidden Name',...forbidden])assert.ok(!payload.includes(token));
  await assert.rejects(publicProfileDirectory(db,{page:-1}),{status:400});
 }finally{await db.end();}
});

test('profiles show separate upvotes and downvotes, reflecting changed votes and visible notes only',async()=>{
 const db=await database();try{
  const note=await createAnnotation(db,'author','Author',validateAnnotation(source));
  await voteAnnotation(db,note.id,'one',1);await voteAnnotation(db,note.id,'two',1);await voteAnnotation(db,note.id,'three',-1);
  let profile=await ownPublicProfile(db,'author');assert.equal(profile.helpfulVotes,2);assert.equal(profile.downvotes,1);
  assert.equal(profile.annotations[0].upvotes,2);assert.equal(profile.annotations[0].downvotes,1);assert.ok(profile.annotations[0].excerpt);
  const signedIn=await readPublicProfile(db,profile.id,{viewerId:'three'});
  assert.equal(signedIn.own,false);
  assert.equal(signedIn.annotations[0].vote,-1);
  assert.equal((await readPublicProfile(db,profile.id,{viewerId:'author'})).own,true);
  assert.ok(!('vote' in (await readPublicProfile(db,profile.id)).annotations[0]));
  const own=(await listOwnAnnotations(db,'author')).annotations[0];assert.equal(own.upvotes,2);assert.equal(own.downvotes,1);assert.equal(own.score,1);
  assert.equal((await readLibrary(db,'author')).downvotes,1);
  await voteAnnotation(db,note.id,'one',-1);profile=await ownPublicProfile(db,'author');assert.equal(profile.helpfulVotes,1);assert.equal(profile.downvotes,2);
  await moderateAnnotation(db,note.id,'mod','hide');profile=await ownPublicProfile(db,'author');assert.equal(profile.helpfulVotes,0);assert.equal(profile.downvotes,0);assert.deepEqual(profile.annotations,[]);
 }finally{await db.end();}
});

test('public profile IDs are random, stable, independent of an annotation, and contain no private account ID',async()=>{
 const db=await database();try{
  const first=await createAnnotation(db,'clerk-private-owner','Public Name',validateAnnotation(source)),second=await createAnnotation(db,'clerk-private-owner','Public Name',validateAnnotation(source));
  const id=await ensurePublicProfile(db,'clerk-private-owner');assert.ok(isPublicProfileId(id));assert.equal(await ensurePublicProfile(db,'clerk-private-owner'),id);assert.notEqual(await ensurePublicProfile(db,'another-private-owner'),id);
  assert.equal((await publicReader(db,first.id)).href,'/readers/'+id);
  await deleteAnnotation(db,first.id,'clerk-private-owner');assert.equal((await readPublicProfile(db,id)).annotations[0].id,second.id);
  const payload=JSON.stringify(await ownPublicProfile(db,'clerk-private-owner'));assert.ok(!payload.includes('clerk-private-owner'));for(const key of forbidden)assert.ok(!payload.includes('"'+key+'"'),key);
  await assert.rejects(readPublicProfile(db,'clerk-private-owner'),{status:404});await assert.rejects(readPublicProfile(db,randomUUID()),{status:404});
 }finally{await db.end();}
});

test('public profile and its preview expose identical visible notes and votes, never private library or moderation data',async()=>{
 const db=await database();try{
  const visible=await createAnnotation(db,'owner-private','Public Reader',validateAnnotation(source));
  const hidden=await createAnnotation(db,'owner-private','Public Reader',validateAnnotation({...source,body:'HIDDEN ANNOTATION PRIVATE SENTINEL'}));
  const deleted=await createAnnotation(db,'owner-private','Public Reader',validateAnnotation({...source,body:'DELETED ANNOTATION PRIVATE SENTINEL'}));
  await voteAnnotation(db,visible.id,'voter-private',1);await voteAnnotation(db,hidden.id,'voter-private',1);
  await moderateAnnotation(db,hidden.id,'moderator-private','hide');await deleteAnnotation(db,deleted.id,'owner-private');
  await reportAnnotation(db,visible.id,'reporter-private',{reason:'other',details:'PRIVATE REPORT SENTINEL'});
  await saveBookmark(db,'owner-private',validateAnnotation({...source,start:1,end:13}),true);
  await db.query("INSERT INTO reader_progress(user_id,play_slug,scene,block_index,text_offset,furthest) VALUES('owner-private','hamlet','private-progress-sentinel',1,2,3)");
  const preview=await ownPublicProfile(db,'owner-private'),publicPage=await readPublicProfile(db,preview.id);assert.deepEqual(publicPage,preview);assert.equal(publicPage.name,'Public Reader');assert.equal(publicPage.total,1);assert.equal(publicPage.helpfulVotes,1);assert.equal(publicPage.annotations[0].body,source.body);
  const payload=JSON.stringify(publicPage);for(const value of ['owner-private','voter-private','moderator-private','reporter-private','PRIVATE SENTINEL','PRIVATE REPORT','private-progress-sentinel',hidden.id,deleted.id])assert.ok(!payload.includes(value),value);for(const key of forbidden)assert.ok(!payload.includes('"'+key+'"'),key);
  // The small popup keeps bodies gated behind a deliberate visit to the page.
  assert.ok(!('body' in (await publicReader(db,visible.id)).annotations[0]));
 }finally{await db.end();}
});

test('hide, restore, deletion and display-name changes are reflected on an existing shared profile',async()=>{
 const db=await database();try{
  const note=await createAnnotation(db,'owner','Earlier Name',validateAnnotation(source)),profile=await ownPublicProfile(db,'owner');
  await db.query("UPDATE community_annotations SET author_name='Current Name' WHERE id=$1",[note.id]);assert.equal((await readPublicProfile(db,profile.id)).name,'Current Name');
  await moderateAnnotation(db,note.id,'mod','hide');let current=await readPublicProfile(db,profile.id);assert.equal(current.total,0);assert.equal(current.name,'Reader');assert.deepEqual(current.annotations,[]);assert.deepEqual(await findPublicReaders(db,{query:'Name'}),[]);
  await moderateAnnotation(db,note.id,'mod','restore');assert.equal((await readPublicProfile(db,profile.id)).total,1);
  await deleteAnnotation(db,note.id,'owner');current=await readPublicProfile(db,profile.id);assert.equal(current.total,0);assert.equal(current.helpfulVotes,0);assert.deepEqual(current.annotations,[]);assert.equal(await ensurePublicProfile(db,'owner'),profile.id);
 }finally{await db.end();}
});

test('reader search uses current published names, handles literal wildcards and omits accounts with no visible notes',async()=>{
 const db=await database();try{
  await createAnnotation(db,'owner-one','Portia',validateAnnotation(source));const hidden=await createAnnotation(db,'owner-two','Portia Hidden',validateAnnotation(source));await moderateAnnotation(db,hidden.id,'mod','hide');
  await createAnnotation(db,'owner-three','Portia Notes',validateAnnotation(source));await ensurePublicProfile(db,'clerk-no-public-annotations');
  await createAnnotation(db,'owner-four','100% Reader',validateAnnotation(source));
  const result=await searchPublicReaders({query:'Portia'},db);assert.deepEqual(result.map(r=>r.name),['Portia','Portia Notes']);assert.ok(result.every(r=>isPublicProfileId(r.id)&&r.href==='/readers/'+r.id&&r.annotations===1));
  const encoded=JSON.stringify(result);assert.ok(!encoded.includes('owner-'));for(const key of forbidden)assert.ok(!encoded.includes('"'+key+'"'));assert.deepEqual(await findPublicReaders(db,{query:'clerk-no'}),[]);
  assert.deepEqual((await findPublicReaders(db,{query:'100%'})).map(r=>r.name),['100% Reader']);assert.deepEqual(await findPublicReaders(db,{query:'%_'}),[]);assert.deepEqual(await findPublicReaders(db,{query:'P'}),[]);assert.deepEqual(await findPublicReaders(db,{query:'x'.repeat(201)}),[]);
  const again=await findPublicReaders(db,{query:'Portia',limit:1});assert.equal(again[0].id,result[0].id);assert.equal(again.length,1);
 }finally{await db.end();}
});

test('public pagination has no duplicates and rejects invalid offsets',async()=>{
 const db=await database();try{
  const note=validateAnnotation(source);for(let index=0;index<23;index++)await db.query("INSERT INTO community_annotations(id,scene,block_index,start_offset,end_offset,quote,body,author_id,author_name,play_slug,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,'owner','Reader',$8,$9)",[randomUUID(),note.scene,note.block,note.start,note.end,note.quote,note.body,note.play,new Date(2026,0,1,0,index)]);
  const first=await ownPublicProfile(db,'owner'),second=await readPublicProfile(db,first.id,{offset:20});assert.equal(first.total,23);assert.equal(first.annotations.length,20);assert.equal(second.annotations.length,3);assert.ok(second.annotations.every(note=>!first.annotations.some(first=>first.id===note.id)));
  await assert.rejects(readPublicProfile(db,first.id,{offset:-1}),{status:400});await assert.rejects(readPublicProfile(db,first.id,{offset:1.2}),{status:400});
 }finally{await db.end();}
});

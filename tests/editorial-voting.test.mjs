import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {newDb} from 'pg-mem';
import {refreshEditorialRevisions} from '../lib/editorial-seed.js';
import {editorialId,editorialRow,EDITORIAL_USER} from '../lib/editorial-identity.js';
import {listAnnotations,voteAnnotation,moderateAnnotation,publicAnnotation} from '../lib/community-store.js';
import {publicContributions} from '../lib/public-profile.js';
import {addTargetedNotes,targetedNotes} from '../lib/targeted-notes.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('editorial identities are stable and source coordinates remain intact',()=>{
 const scene={id:'1-1',blocks:[{text:'A useful passage.'}]},play={slug:'sample'};
 const note={id:'n1',block:0,start:2,end:8,quote:'useful',body:'An interpretation.'};
 const row=editorialRow(play,scene,note);
 assert.equal(row[0],editorialId('sample/1-1/n1'));assert.equal(row[7],EDITORIAL_USER);
 assert.match(row[0],/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
 assert.equal(editorialRow(play,scene,{...note,quote:'wrong'}),null);
 assert.notEqual(row[0],editorialId('sample/1-2/n1'));
});

test('focused notes resolve once against their source',()=>{
 for(const slug of Object.keys(targetedNotes)){
  const play=JSON.parse(read('public/plays/'+slug+'.json'));
  addTargetedNotes(play);addTargetedNotes(play);
  for(const [i,[sceneId,block,quote]] of targetedNotes[slug].entries()){
   const scene=play.scenes.find(s=>s.id===sceneId),notes=scene.notes.filter(n=>n.id===slug+'-focused-'+(i+1));
   assert.equal(notes.length,1);assert.equal(scene.blocks[block].text.slice(notes[0].start,notes[0].end),quote);
  }
 }
});

test('editorial and reader notes share voting and moderation without duplicate markers',async()=>{
 const memory=newDb();memory.public.registerFunction({name:'char_length',args:['text'],returns:'integer',implementation:s=>[...s].length});
 memory.public.none(read('db/002-community.sql'));memory.public.none(read('db/003-community-trust.sql'));memory.public.none(read('db/004-reader-library.sql'));memory.public.none(read('db/005-play-library.sql'));
 memory.public.none('ALTER TABLE community_annotations ADD COLUMN source_note_id TEXT');
 memory.public.none('ALTER TABLE community_annotations ADD COLUMN gif JSONB');
 const {Client}=memory.adapters.createPg(),db=new Client();await db.connect();
 try{
  const id=editorialId('fixture/1-1/n1');
  await db.query("INSERT INTO community_annotations(id,scene,block_index,start_offset,end_offset,quote,body,author_id,author_name,play_slug,source_note_id) VALUES($1,'1-1',1,0,6,'sample','A useful reading.',$2,'Left Unsaid','hamlet','n1')",[id,EDITORIAL_USER]);
  await voteAnnotation(db,id,'reader-one',1);await voteAnnotation(db,id,'reader-two',-1);
  let result=await listAnnotations(db,{play:'hamlet',scene:'1-1',viewerId:'reader-one'});
  assert.equal(result.annotations[0].vote,1);assert.equal(result.annotations[0].upvotes,1);assert.equal(result.annotations[0].downvotes,1);
  assert.deepEqual(result.anchors,[]);
  const readerId='00000000-0000-4000-8000-000000000001';
  await db.query("INSERT INTO community_annotations(id,scene,block_index,start_offset,end_offset,quote,body,author_id,author_name,play_slug) VALUES($1,'1-1',1,0,6,'sample','A reader interpretation.','reader-author','Reader','hamlet')",[readerId]);
  await voteAnnotation(db,readerId,'reader-one',1);
  await voteAnnotation(db,readerId,'reader-two',1);
  result=await listAnnotations(db,{play:'hamlet',scene:'1-1'});
  assert.equal(result.annotations[0].id,readerId);
  assert.equal(result.annotations[1].id,id);
  await moderateAnnotation(db,id,'moderator','hide');
  await assert.rejects(()=>publicAnnotation(db,id),/unavailable/);
  const profile=await publicContributions(db,EDITORIAL_USER,{bodies:true});
  assert.equal(profile.total,0);assert.deepEqual(profile.annotations,[]);
  result=await listAnnotations(db,{play:'hamlet',scene:'1-1'});
  assert.equal(result.total,1);assert.equal(result.annotations[0].id,readerId);assert.deepEqual(result.hiddenEditorialIds,['n1']);
  await moderateAnnotation(db,id,'moderator','restore');
  assert.equal((await publicAnnotation(db,id)).upvotes,1);
  assert.equal((await publicContributions(db,EDITORIAL_USER,{bodies:true})).total,1);
 }finally{await db.end();}
});

test('reviewed editorial revisions update only approved source bodies',async()=>{
 const calls=[],id='the-merchant-of-venice-focused-15';
 const row=['stable-id','1-1',0,0,6,'sample','Corrected interpretation.',EDITORIAL_USER,'Left Unsaid','the-merchant-of-venice',id];
 const other=[...row];other[10]='reader-note';
 const reader=[...row];reader[7]='reader-author';
 await refreshEditorialRevisions({query:async(...args)=>calls.push(args)},[row,other,reader]);
 assert.equal(calls.length,1);
 assert.match(calls[0][0],/SET body=\$2 WHERE id=\$1 AND author_id=\$3 AND source_note_id=\$4/);
 assert.deepEqual(calls[0][1],['stable-id','Corrected interpretation.',EDITORIAL_USER,id]);
});

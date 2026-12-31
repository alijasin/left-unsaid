import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {newDb} from 'pg-mem';
import {getPlay} from '../lib/play-catalogue.js';
import {validateReading,saveProgress,readProgress} from '../lib/reading-progress.js';
import {sceneSize,sourcePosition,positionAnchor,mergeReading,readingPercent,positionPercent,readingGroups,continueReading,readingEligibility,readingHref,resumeTarget} from '../public/reading-model.js';
import catalogue from '../public/catalogue.json' with {type:'json'};
const schema=fs.readFileSync('db/006-reading-progress.sql','utf8');
// pg-mem otherwise flags the deliberately skipped CREATE TABLE clauses on a migration rerun.
async function database(){const memory=newDb({noAstCoverageCheck:true});memory.public.registerFunction({name:'char_length',args:['text'],returns:'integer',implementation:t=>t.length});memory.public.none(fs.readFileSync('db/002-community.sql','utf8'));memory.public.none(schema);const {Client}=memory.adapters.createPg(),db=new Client();await db.connect();return db;}
const sample={play:'hamlet',scene:'1-1',block:1,offset:4,completed:false,revision:0};

test('Continue links restore the exact corrected position even with stale or unavailable sync',()=>{
 const play=getPlay('hamlet'),scene=play.scenes[0],position=Math.round(sceneSize(scene)*.5);
 const corrected={...sample,...positionAnchor(scene,position),position,total:sceneSize(scene),furthest:position};
 const href=readingHref(corrected),stale={...corrected,block:0,offset:0,position:0};
 for(const rows of [[],[stale],[corrected]]){
  const target=resumeTarget(play,rows,href);
  assert.equal(target.scene,scene.id);assert.deepEqual({block:target.block,offset:target.offset},positionAnchor(scene,position));
 }
 assert.equal(resumeTarget(play,[corrected],readingHref({play:play.slug,scene:scene.id})),corrected);
 assert.equal(resumeTarget(play,[],href.replace('at='+position,'at=999999999999999999999')).offset,0);
 assert.equal(resumeTarget(play,[],href.replace('#1-1','#missing')),null);
 assert.equal(positionPercent({...corrected,furthest:corrected.total,position:Math.floor(corrected.total*.25)}),24);
});

test('delayed sync responses cannot move the local resume point backwards',()=>{
 const old={revision:1,position:10,furthest:500,completed:false,lastReadAt:'2026-11-04T10:00:00Z'};
 const latest={...old,position:300,lastReadAt:'2026-11-04T10:01:00Z'};
 assert.equal(mergeReading(latest,old).position,300);
 assert.equal(mergeReading(old,latest).position,300);
 assert.equal(mergeReading({...latest,revision:2},old).revision,2);
});

test('progress positions are validated against the selected edition and round-trip across blocks',()=>{
 const scene=getPlay('hamlet').scenes[0],total=sceneSize(scene);
 for(const position of [0,1,20,Math.floor(total*.6),total]){const anchor=positionAnchor(scene,position);assert.ok(sourcePosition(scene,anchor.block,anchor.offset)<=total);}
 assert.equal(validateReading(sample).position,sourcePosition(scene,1,4));
 for(const patch of [{play:'../../secret'},{scene:'missing'},{block:-1},{offset:-1},{offset:1e8},{completed:'true'},{revision:-1},{block:'1'}])assert.throws(()=>validateReading({...sample,...patch}));
 for(const position of [-1,total+1,1.5])assert.throws(()=>validateReading({...sample,action:'position',position},true));
 assert.throws(()=>validateReading({...sample,action:'delete'},true));
});

test('rereading moves the resume position backwards without reducing furthest progress or completion',async()=>{
 const db=await database();try{
  const ahead=validateReading({...sample,block:8,offset:5}),first=await saveProgress(db,'owner',ahead);
  const earlier=await saveProgress(db,'owner',validateReading(sample));
  assert.ok(earlier.progress.position<first.progress.position);assert.equal(earlier.progress.furthest,first.progress.furthest);
  await saveProgress(db,'owner',validateReading({...sample,completed:true}));
  const reread=await saveProgress(db,'owner',validateReading(sample));assert.equal(reread.progress.completed,true);assert.equal(readingPercent(reread.progress),100);
 }finally{await db.end();}
});

test('manual corrections survive stale automatic saves, including a delayed save from another device',async()=>{
 const db=await database();try{
  await saveProgress(db,'owner',validateReading({...sample,completed:true}));
  const reset=await saveProgress(db,'owner',validateReading({...sample,action:'reset'},true),true);
  assert.equal(reset.progress.revision,1);assert.equal(reset.progress.furthest,0);assert.equal(reset.progress.completed,false);assert.equal(reset.progress.lastReadAt,null);
  const stale=await saveProgress(db,'owner',validateReading({...sample,completed:true}));assert.equal(stale.conflict,true);assert.equal(stale.progress.furthest,0);
  const position=await saveProgress(db,'owner',validateReading({...sample,action:'position',position:500},true),true);assert.equal(position.progress.revision,2);assert.equal(position.progress.furthest,500);
  const fresh=await saveProgress(db,'owner',validateReading({...sample,revision:2}));assert.equal(fresh.conflict,undefined);assert.equal(fresh.progress.furthest,500);
 }finally{await db.end();}
});

test('progress is private to its owner and identical scene names in different plays remain independent',async()=>{
 const db=await database();try{
  await saveProgress(db,'owner',validateReading(sample));await saveProgress(db,'other',validateReading({...sample,completed:true}));
  await saveProgress(db,'owner',validateReading({...sample,play:'macbeth',block:1,offset:0}));
  const own=await readProgress(db,'owner');assert.equal(own.length,2);assert.ok(own.every(r=>!r.completed));assert.ok(own.every(r=>!('user_id' in r)));
  assert.equal((await readProgress(db,'nobody')).length,0);
  await db.query(schema);assert.equal((await readProgress(db,'owner')).length,2);
 }finally{await db.end();}
});

test('reading eligibility requires a settled foreground page and six seconds at the ending',()=>{
 const valid={now:1000,visible:true,focused:true,settled:true,ending:true,panelOpen:false};
 const started=readingEligibility({},valid);assert.equal(started.completed,false);
 assert.equal(readingEligibility(started,{...valid,now:6999}).completed,false);
 assert.equal(readingEligibility(started,{...valid,now:7000}).completed,true);
 for(const change of [{visible:false},{focused:false},{settled:false},{ending:false},{panelOpen:true}]){const result=readingEligibility(started,{...valid,now:8000,...change});assert.equal(result.completed,false);assert.equal(result.endSince,null);}
});

test('coalesced offline saves keep the furthest point; delayed saves cannot replace a newer resume point',async()=>{
 const db=await database();try{
  const latest=await saveProgress(db,'owner',validateReading({...sample,block:8,offset:5,furthest:1500,observedAt:'2026-01-02T12:00:00Z'}));
  const delayed=await saveProgress(db,'owner',validateReading({...sample,furthest:2000,observedAt:'2026-01-01T12:00:00Z'}));
  assert.equal(delayed.progress.furthest,2000);assert.equal(delayed.progress.position,latest.progress.position);
  assert.equal(delayed.progress.lastReadAt.toISOString(),'2026-01-02T12:00:00.000Z');
  assert.throws(()=>validateReading({...sample,furthest:1e8}));
 }finally{await db.end();}
});

test('Continue advances from a finished scene and corrections can deliberately lower the displayed progress',()=>{
 const play=catalogue.plays.find(p=>p.slug==='hamlet'),first=play.readingSections[0],second=play.readingSections[1];
 const row={...sample,position:first.total-1,furthest:first.total,total:first.total,completed:true,lastReadAt:'2026-11-03T12:00:00Z'};
 assert.equal(continueReading(play,[row]).scene,second.id);
 assert.equal(continueReading(play,[{...row,position:10}]).scene,first.id,'A reread keeps its own latest position even when the scene is already marked read');
 const groups=readingGroups([row],catalogue);assert.equal(groups[0].completed,1);assert.ok(groups[0].percent>0);
 const corrected=mergeReading(row,{...row,revision:1,furthest:0,completed:false,lastReadAt:null});
 assert.equal(readingGroups([corrected],catalogue).length,0);
 assert.equal(mergeReading(corrected,row),corrected);
 const all=play.readingSections.map((s,i)=>({...row,scene:s.id,total:s.total,position:s.total-1,furthest:s.total,lastReadAt:new Date(1762171200000+i*1000).toISOString()}));
 assert.equal(continueReading(play,all),null);assert.equal(readingGroups(all,catalogue)[0].percent,100);
});

test('all catalogue reading sections match the authoritative edition without fetching whole plays for the profile',()=>{
 for(const meta of catalogue.plays){const play=getPlay(meta.slug);assert.equal(meta.readingSections.length,play.scenes.length);for(const scene of play.scenes)assert.equal(meta.readingSections.find(s=>s.id===scene.id).total,sceneSize(scene));}
});

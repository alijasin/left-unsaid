import test from 'node:test';
import assert from 'node:assert/strict';
import {getPlay} from '../lib/play-catalogue.js';
import {hasReachedPassage} from '../public/spoiler-policy.js';
import {readingSections,sourcePosition,positionAnchor,sceneSize,readingHref} from '../public/reading-model.js';
import catalogue from '../public/catalogue.json' with {type:'json'};
const play=getPlay('hamlet'),sections=readingSections(play);
const note=play.scenes.flatMap(s=>s.notes).find(n=>n.id==='hamlet-seems'),future=note.related[0];
const context={play:play.slug,scene:'1-2',anchor:note,rows:[],sections};
test('future passages stay protected until their exact point is reached; earlier passages remain visible',()=>{
 assert.equal(hasReachedPassage(future,context),false);
 assert.equal(hasReachedPassage(future,{...context,rows:[{play:'macbeth',scene:future.scene,completed:true}]}),false);
 assert.equal(hasReachedPassage(future,{...context,rows:[{play:play.slug,scene:future.scene,furthest:future.position-1}]}),false);
 assert.equal(hasReachedPassage(future,{...context,rows:[{play:play.slug,scene:future.scene,furthest:future.position}]}),true);
 assert.equal(hasReachedPassage(future,{...context,rows:[{play:play.slug,scene:future.scene,completed:true}]}),true);
 const earlier={play:play.slug,scene:'1-1',block:1,end:1,position:1};assert.equal(hasReachedPassage(earlier,context),true);
 assert.equal(hasReachedPassage({...future,scene:'missing'},context),false);
 assert.equal(hasReachedPassage(null,context),false);
});
test('later lines within the same scene are protected independently of act and scene numbers',()=>{
 const same={play:play.slug,scene:'1-2',block:note.block,end:note.end+1};
 assert.equal(hasReachedPassage(same,context),false);
 assert.equal(hasReachedPassage({...same,end:note.end},context),true);
 assert.equal(hasReachedPassage({...same,block:note.block+1,end:0},context),false);
});
test('every connection and later-context gate points to its actual source position',()=>{
 let count=0;
 for(const meta of catalogue.plays){const p=getPlay(meta.slug);for(const scene of p.scenes)for(const n of scene.notes){
  for(const target of [...(n.related||[]),...(n.laterContext||[]).map(c=>c.until)]){
   const destination=p.scenes.find(s=>s.id===target.scene);assert.ok(destination,target.scene);
   assert.equal(target.position,sourcePosition(destination,target.block,target.end));
  }
  count+=(n.laterContext||[]).length;
 }}
 assert.equal(count,29);
 const safe=getPlay('macbeth').scenes.flatMap(s=>s.notes).find(n=>n.id==='macbeth-wood');
 assert.doesNotMatch(safe.body,/soldiers|branches|eventual fulfilment/);assert.match(safe.laterContext[0].text,/branches/);
 const merchant=getPlay('the-merchant-of-venice').scenes.flatMap(s=>s.notes).find(n=>n.id==='4-1-n8');
 assert.doesNotMatch(merchant.why,/rules against/);assert.match(merchant.laterContext[0].text,/rules against/);
});
test('a manually adjusted scene has a resumable link and an exact source position',()=>{
 const scene=play.scenes[1],position=Math.round(sceneSize(scene)*.5),anchor=positionAnchor(scene,position);
 assert.equal(sourcePosition(scene,anchor.block,anchor.offset),position);
 assert.equal(readingHref({play:play.slug,scene:scene.id}),'/plays/hamlet?resume=1#1-2');
});

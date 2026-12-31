import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {catalogue} from '../catalogue.mjs';
const shakespeare=catalogue.filter(p=>p.authorId==='william-shakespeare');
import merchant from '../public/play.json' with {type:'json'};
import {getPlay} from '../lib/play-catalogue.js';
import {sourceLines,partitionPassage} from '../public/annotation-anchors.js';
import {sortPlays,compositionDate} from '../public/library-browsing.js';
import {resolvePassage} from '../public/passage-links.js';

test('the 38-play collection has complete acts, unique sections, valid notes, and licensed source files',()=>{
 assert.equal(shakespeare.length,38);assert.equal(new Set(catalogue.map(p=>p.slug)).size,catalogue.length);
 for(const meta of shakespeare){
  const play=getPlay(meta.slug);assert.equal(play.slug,meta.slug);
  assert.equal(new Set(play.scenes.map(s=>s.id)).size,play.scenes.length,meta.slug);
  assert.deepEqual([...new Set(play.scenes.filter(s=>s.act>=1&&s.act<=5).map(s=>s.act))],[1,2,3,4,5],meta.slug);
  assert.ok(play.scenes.reduce((n,s)=>n+s.blocks.filter(b=>b.type==='speech').length,0)>100,meta.slug);
  assert.ok(play.characters.length>=5,meta.slug);
  const license=fs.readFileSync('public'+play.sourceText,'utf8');assert.match(license,/PROJECT GUTENBERG/i);
  for(const scene of play.scenes){for(const note of scene.notes)assert.equal(scene.blocks[note.block].text.slice(note.start,note.end),note.quote,meta.slug);
   for(const block of scene.blocks){if(block.type!=='speech')continue;const units=sourceLines(block.text,block.verse);
    const parts=partitionPassage(block.text,[],units.slice(0,2),units[0],units.flatMap(u=>[u.start,u.end]));
    assert.equal(parts.map(p=>p.text).join(''),block.text,meta.slug);
    for(const unit of units)assert.ok(unit.end-unit.start<=1200,meta.slug+' '+scene.id);
   }
  }
 }
});

test('curated connections resolve to exact source passages and link back to their origin',()=>{
 let connections=0;
 for(const slug of ['hamlet','macbeth','romeo-and-juliet']){
  const play=getPlay(slug),notes=new Map(play.scenes.flatMap(s=>s.notes.map(n=>[n.id,{scene:s,note:n}])));
  assert.equal(notes.size,play.totalNotes,slug+' has unique note IDs');
  assert.ok(play.totalNotes>=40,slug+' has sustained coverage');
  for(const scene of play.scenes){
   assert.ok(scene.notes.length>0,slug+'/'+scene.id+' has a note');
   for(const note of scene.notes){
    assert.ok(note.body.split(/\s+/).length<=90,'Keep notes concise: '+note.id);
    for(const link of note.related||[]){
     connections++;
     const resolved=resolvePassage(play,link);assert.ok(resolved,link.id);
     assert.equal(play.scenes[resolved.sceneIndex].blocks[resolved.block].text.slice(resolved.start,resolved.end),link.quote);
     assert.ok(notes.get(link.id).note.related.some(back=>back.id===note.id),'Return connection: '+note.id);
     assert.notEqual(link.id,note.id);
    }
   }
  }
 }
 assert.ok(connections>=150);
});

test('passage navigation rejects invalid, cross-play and oversized ranges; return anchors need no note ID',()=>{
 const play=getPlay('hamlet'),scene=play.scenes[0],note=scene.notes[0];
 const target={play:play.slug,scene:scene.id,block:note.block,start:note.start,end:note.end};
 assert.equal(resolvePassage(play,target).sceneIndex,0);
 for(const change of [{play:'macbeth'},{scene:'missing'},{block:-1},{start:-1},{start:'0'},{end:100000},{end:note.start}])assert.equal(resolvePassage(play,{...target,...change}),null);
 assert.equal(resolvePassage(play,null),null);
});

test('timeline dates are composition estimates; sorting preserves all plays and never mutates the catalogue',()=>{
 for(const play of shakespeare){assert.ok(play.dateStart>=1589&&play.dateEnd<=1614);assert.ok(play.dateEnd>=play.dateStart);assert.match(compositionDate(play),/^c\. 1\d{3}(–1\d{3})?$/);}
 const original=catalogue.map(p=>p.slug),timeline=sortPlays(catalogue),titles=sortPlays(catalogue,'title');
 assert.deepEqual(catalogue.map(p=>p.slug),original);
 assert.equal(timeline[0].slug,'ajax');assert.equal(timeline.at(-1).slug,'the-apple-cart');
 assert.equal(titles[0].slug,'the-acharnians');
 assert.equal(new Set(timeline.map(p=>p.slug)).size,catalogue.length);
 assert.equal(sortPlays([{title:'Unknown',slug:'unknown'},...catalogue]).at(-1).slug,'unknown');
 assert.equal(compositionDate({}),'Undated');assert.equal(compositionDate({dateStart:-429,dateEnd:-429}),'c. 429 BCE');
});
test('Merchant keeps every original block, note ID, and offset; framing sections survive in other plays',()=>{
 const actual=getPlay('the-merchant-of-venice');assert.deepEqual(actual.scenes,merchant.scenes);assert.equal(actual.totalNotes,201);
 assert.equal(getPlay('henry-v').scenes[0].label,'Prologue');
 assert.equal(getPlay('henry-viii').scenes[0].label,'Prologue');
 assert.match(getPlay('the-taming-of-the-shrew').scenes[0].label,/Induction/);
 assert.equal(getPlay('the-tempest').scenes.at(-1).label,'Epilogue');
 assert.match(getPlay('pericles').scenes[0].label,/Chorus/);
 assert.equal(getPlay('the-two-noble-kinsmen').coauthor,'John Fletcher');
});

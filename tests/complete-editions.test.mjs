import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {completeEditions,sourceFile} from '../complete-editions.mjs';
import {parseComplete} from '../lib/complete-parser.mjs';
import {getPlay} from '../lib/play-catalogue.js';
import {validateWork} from '../lib/work-validation.mjs';
import {sourceLines} from '../public/annotation-anchors.js';
import catalogue from '../public/catalogue.json' with {type:'json'};
import receipts from '../docs/complete-editions-audit.json' with {type:'json'};
import published from '../docs/published-edition-fingerprints.json' with {type:'json'};
const hash=value=>createHash('sha256').update(value).digest('hex');
test('the expanded historical editions reproduce their retained sources, endings, sections and bounded annotation units',()=>{
 assert.equal(completeEditions.length,122);assert.equal(receipts.length,122);assert.equal(catalogue.plays.length,196);
 assert.equal(new Set(completeEditions.map(c=>c.slug)).size,122);
 for(const cfg of completeEditions){
  const play=getPlay(cfg.slug),receipt=receipts.find(r=>r.slug===cfg.slug);validateWork(play,catalogue.authors);
  const raw=fs.readFileSync(sourceFile(cfg),'utf8'),parsed=parseComplete(raw,cfg),download=fs.readFileSync('public'+play.sourceText,'utf8');
  assert.equal(hash(raw),receipt.sourceSHA256,cfg.slug);assert.equal(hash(download),receipt.publicTextSHA256,cfg.slug);
  assert.deepEqual(play.scenes.map(s=>s.blocks),parsed.scenes.map(s=>s.blocks),cfg.slug);assert.ok(receipt.words>1000,cfg.slug);
  if(cfg.expectedEnding)assert.ok(play.scenes.at(-1).blocks.at(-1).text.endsWith(cfg.expectedEnding),cfg.slug);
  if(cfg.acts)assert.equal(new Set(play.scenes.map(s=>s.act)).size,cfg.acts,cfg.slug);
  if(cfg.anonymousPublication)assert.ok(cfg.anonymousPublication+71<=2026);
  if(cfg.translatorDeath)assert.ok(cfg.translatorDeath+71<=2026);
  assert.ok(download.includes(play.source));
  for(const scene of play.scenes)for(const block of scene.blocks){
   assert.ok(!/^INTRODUCTION|^THE FULL PROJECT GUTENBERG|^\[Footnote:/i.test(block.text),cfg.slug);
   if(block.type==='speech')for(const unit of sourceLines(block.text,block.verse))assert.ok(unit.end-unit.start<=1200,cfg.slug);
  }
 }
});
test('all 68 published editions retain their exact scene blocks, characters and annotation anchors',()=>{
 assert.equal(published.length,68);
 for(const row of published){const work=JSON.parse(fs.readFileSync(row.file));assert.equal(hash(JSON.stringify({scenes:work.scenes,characters:work.characters})),row.sha256,row.slug);}
});
test('complete surviving Greek collections and the principal Wilde and Marlowe plays have no duplicate variants',()=>{
 for(const [author,count]of [['sophocles',7],['aristophanes',11],['oscar-wilde',7],['christopher-marlowe',7]])assert.equal(catalogue.plays.filter(p=>p.authorId===author).length,count,author);
 assert.equal(getPlay('dido-queen-of-carthage').coauthor,'Thomas Nashe');
 const faust=getPlay('faust-part-two');assert.equal(new Set(faust.scenes.map(s=>s.act)).size,5);assert.match(faust.scenes.at(-1).blocks.at(-1).text,/The ever-womanly\nDraws us above\.$/);
 const bores=getPlay('the-bores');assert.equal(bores.scenes[0].actLabel,'Prologue');assert.ok(bores.scenes[0].blocks.some(b=>b.speaker==='NAIAD'&&b.text.startsWith('Mortals,')));
 assert.ok(getPlay('psyche').scenes.some(s=>/interlude/i.test(s.label)));assert.ok(getPlay('the-apple-cart').scenes.some(s=>/interlude/i.test(s.label)));
});
test('multi-part drama keeps every part once and public downloads exclude newer introductory or appended material',()=>{
 const emperor=getPlay('emperor-and-galilean'),damascus=getPlay('the-road-to-damascus'),dance=getPlay('the-dance-of-death');
 assert.equal(new Set(emperor.scenes.map(s=>s.act)).size,10);assert.match(emperor.scenes[0].label,/Caesar/);assert.match(emperor.scenes.at(-1).label,/Emperor Julian/);
 assert.equal(new Set(damascus.scenes.map(s=>s.id.split('-').slice(0,2).join('-'))).size,3);assert.equal(new Set(dance.scenes.map(s=>s.act)).size,2);
 const words=receipts.find(r=>r.slug==='the-road-to-damascus').words;assert.ok(words>43000&&words<65000,'Do not repeat later parts inside earlier selections.');
 const road=fs.readFileSync('public'+damascus.sourceText,'utf8');assert.ok(!/Gunnar Oll[eé]n|INTRODUCTION BY GUNNAR/i.test(road));
 const apple=fs.readFileSync('public'+getPlay('the-apple-cart').sourceText,'utf8');assert.ok(!/Mr Shaw Replies to His Critics|Interview.*1943/i.test(apple));
 assert.match(apple,/SOURCE AND REUSE/);assert.match(fs.readFileSync('public'+getPlay('the-physician-in-spite-of-himself').sourceText,'utf8'),/Bibliomania/);
});

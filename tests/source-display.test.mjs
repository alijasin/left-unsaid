import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sourceSpeakerMarks,sourceDisplayOverride,sourceDisplayRules} from '../public/source-display.js';
import {presentationFor} from '../public/reading-presentation.js';
import {sourceLines} from '../public/annotation-anchors.js';
import {legacySectionDestination} from '../lib/legacy-sections.mjs';

test('reviewed source labels and directions match the published text',()=>{
 const {speakers,overrides}=sourceDisplayRules();
 for(const slug of new Set([...Object.keys(speakers),...Object.keys(overrides)])){
  const {scenes}=JSON.parse(readFileSync(new URL('../public/plays/'+slug+'.json',import.meta.url),'utf8'));
  for(const [key,labels] of Object.entries(speakers[slug]||{})){
   const [id,index]=key.split('/'),scene=scenes.find(s=>s.id===id),text=scene.blocks[Number(index)].text;
   const marks=sourceSpeakerMarks(slug,id,Number(index),text);
   assert.equal(marks.length,labels.length,slug+'/'+key);
   for(const mark of marks)assert.equal(text.slice(mark.start,mark.end),mark.speaker+'.');
  }
  for(const [key,rule] of Object.entries(overrides[slug]||{})){
   const [id,index]=key.split('/'),scene=scenes.find(s=>s.id===id),text=scene.blocks[Number(index)].text;
   assert.ok(sourceDisplayOverride(slug,id,Number(index),text),slug+'/'+key);
   const display=presentationFor({slug,genre:'Play'},scene,Number(index));
   assert.equal(display.verse,false);
   if(rule.direction)assert.equal(display.direction,true);
  }
 }
});

test('long verse-labelled prose splits without changing source offsets',()=>{
 const text='A sentence. '.repeat(35).trim(),lines=sourceLines(text,true);
 assert.ok(lines.length>1);
 for(const line of lines){assert.equal(text.slice(line.start,line.end),line.text);assert.ok(line.text.length<=180);}
 assert.deepEqual(sourceLines('First line\nSecond line',true).map(l=>l.text),['First line','Second line']);
});

test('legacy section routes redirect only to real scenes',()=>{
 const play={scenes:[{id:'1-1',act:1,scene:1},{id:'1-2',act:1,scene:2}]};
 const getPlay=slug=>['hamlet','ivanov'].includes(slug)?play:null;
 assert.equal(legacySectionDestination('hamlet','scenes','act-1-scene-1',getPlay),'/plays/hamlet/sections/1-1');
 assert.equal(legacySectionDestination('hamlet','scenes','section-2',getPlay),'/plays/hamlet/sections/1-2');
 assert.equal(legacySectionDestination('hamlet','acts','act-1',getPlay),'/plays/hamlet/sections/1-1');
 assert.equal(legacySectionDestination('ivanov','scenes','act-1-scene-1',getPlay),'/plays/ivanov#1-1');
 assert.equal(legacySectionDestination('hamlet','scenes','act-9-scene-1',getPlay),null);
 assert.equal(legacySectionDestination('unknown','acts','act-1',getPlay),null);
});

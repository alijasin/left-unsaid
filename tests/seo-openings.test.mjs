import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {featuredWorks,sectionPath} from '../lib/featured-sections.mjs';
import {seoPaths,fullTextPath} from '../lib/seo-urls.mjs';
import {addOpeningNotes,openingNotes} from '../lib/opening-notes.mjs';
const getPlay=slug=>JSON.parse(fs.readFileSync(new URL('../public/plays/'+slug+'.json',import.meta.url),'utf8'));
test('featured openings have stable, non-overlapping source anchors',()=>{
 for(const slug of featuredWorks){
  const play=getPlay(slug);addOpeningNotes(play);addOpeningNotes(play);
  for(const [index,[block,quote,body]] of openingNotes[slug].entries()){
   const notes=play.scenes[0].notes.filter(n=>n.id===slug+'-opening-'+(index+1));
   assert.equal(notes.length,1,slug);const note=notes[0];
   assert.equal(note.block,block);assert.equal(note.body,body);
   assert.equal(play.scenes[0].blocks[block].text.slice(note.start,note.end),quote);
  }
 }
});
test('sitemap includes each featured canonical section once',()=>{
 const catalogue={authors:[{id:'writer'}],plays:featuredWorks.map(slug=>({slug}))};
 const paths=seoPaths(catalogue,getPlay);
 assert.equal(new Set(paths).size,paths.length);
 for(const slug of featuredWorks){assert.ok(paths.includes(fullTextPath(slug)));for(const scene of getPlay(slug).scenes)assert.ok(paths.includes(sectionPath(slug,scene)));}
 assert.throws(()=>seoPaths(catalogue,()=>null),/Missing featured work/);
});

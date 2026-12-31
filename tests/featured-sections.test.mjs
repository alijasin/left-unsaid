import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {featuredWorks,sectionKey,sectionLabel,sectionPath,resolveSection} from '../lib/featured-sections.mjs';
test('featured section URLs resolve uniquely and legacy numbering redirects to canonical keys',()=>{
 assert.equal(featuredWorks.length,10);
 for(const slug of featuredWorks){
  const play=JSON.parse(fs.readFileSync(new URL('../public/plays/'+slug+'.json',import.meta.url),'utf8'));
  const keys=new Set();
  for(const [index,scene] of play.scenes.entries()){
   const key=sectionKey(scene);
   assert.match(key,/^[a-z0-9-]+$/);assert.ok(!keys.has(key),slug+': '+key);keys.add(key);
   assert.ok(sectionLabel(scene));assert.ok(scene.blocks.some(b=>b.text?.trim()));
   assert.equal(resolveSection(play.scenes,key).scene.id,scene.id);
   assert.equal(resolveSection(play.scenes,'section-'+(index+1)).canonical,key);
   assert.equal(sectionPath(slug,scene),'/plays/'+slug+'/sections/'+key);
  }
  assert.equal(resolveSection(play.scenes,'section-9999'),null);
 }
});

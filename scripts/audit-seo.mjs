import fs from 'node:fs';
import {catalogue} from '../catalogue.mjs';
import {canonicalUrl,SITE_ORIGIN} from '../lib/site-origin.js';
import {featuredWorks,sectionKey,resolveSection} from '../lib/featured-sections.mjs';
import {seoPaths} from '../lib/seo-urls.mjs';
import {addOpeningNotes,openingNotes} from '../lib/opening-notes.mjs';
const errors=[],plays=new Map();
const readPlay=slug=>{
 if(!plays.has(slug)){
  try{plays.set(slug,JSON.parse(fs.readFileSync(new URL('../public/plays/'+slug+'.json',import.meta.url),'utf8')));}
  catch{errors.push('Missing or invalid text: '+slug);return null;}
 }
 return plays.get(slug);
};
for(const meta of catalogue){
 if(!meta.title||!meta.description||!meta.author)errors.push('Missing metadata: '+meta.slug);
 if(!readPlay(meta.slug)?.scenes?.[0]?.blocks?.some(b=>b.text?.trim()))errors.push('Missing opening text: '+meta.slug);
}
let authors=[];
try{authors=JSON.parse(fs.readFileSync(new URL('../public/catalogue.json',import.meta.url),'utf8')).authors;}catch{errors.push('Missing public catalogue');}
try{
 const paths=seoPaths({authors,plays:catalogue},readPlay),seen=new Set();
 for(const path of paths){
  const url=canonicalUrl(path),parsed=new URL(url);
  if(seen.has(url))errors.push('Duplicate URL: '+url);
  seen.add(url);
  if(parsed.origin!==SITE_ORIGIN||parsed.search||parsed.hash||parsed.pathname!==path)errors.push('Noncanonical path: '+path);
 }
 for(const slug of featuredWorks){
  const play=readPlay(slug);if(!play)continue;
  for(const scene of play.scenes){
   const key=sectionKey(scene);
   if(!/^[a-z0-9-]+$/.test(key)||resolveSection(play.scenes,key)?.scene!==scene)errors.push('Invalid section: '+slug+'/'+key);
   if(!scene.blocks?.some(b=>b.text?.trim()))errors.push('Empty section: '+slug+'/'+key);
  }
  if(!openingNotes[slug]?.length)errors.push('Missing opening plan: '+slug);
  try{addOpeningNotes(play);}catch(error){errors.push(error.message);}
 }
 console.log('Checked '+catalogue.length+' works, '+seen.size+' sitemap URLs and '+featuredWorks.length+' featured openings.');
}catch(error){errors.push(error.message);}
for(const error of errors)console.error(error);
if(errors.length)process.exitCode=1;

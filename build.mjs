import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {editorial,characters} from './editorial.mjs';
import { EDITORIAL_AUTHOR } from './public/editorial-author.js';
import {attachLaterContext} from './lib/later-context-build.mjs';
const root=path.dirname(fileURLToPath(import.meta.url));
const source=fs.readFileSync(path.join(root,'source.html'),'utf8');
const decode=s=>s.replace(/&#(x[\da-f]+|\d+);/gi,(_,v)=>String.fromCodePoint(v[0]==='x'?parseInt(v.slice(1),16):Number(v))).replace(/&([a-z]+);/gi,(_,n)=>({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',mdash:'—',ndash:'–',rsquo:'’',lsquo:'‘',ldquo:'“',rdquo:'”'}[n]??`&${n};`));
const text=s=>decode(s.replace(/\s+/g,' ').replace(/<br\s*\/?\s*>/gi,'\n').replace(/<[^>]+>/g,'')).split('\n').map(l=>l.trim()).join('\n').trim();
const romans={I:1,II:2,III:3,IV:4,V:5,VI:6,VII:7,VIII:8,IX:9};
const scenes=[];let act=0,current;
const play=source.slice(source.indexOf('<h2> <a id="sceneI_22.1"'),source.indexOf('*** END OF THE PROJECT GUTENBERG'));
for(const m of play.matchAll(/<(h2|h3|p)\b([^>]*)>([\s\S]*?)<\/\1>/g)){
 const value=text(m[3]);
 if(m[1]==='h2'){const a=value.match(/^ACT ([IVX]+)$/);if(a)act=romans[a[1]];continue}
 if(m[1]==='h3'){const sc=value.match(/^SCENE ([IVX]+)\.\s*([\s\S]+)$/);if(!sc)continue;current={id:`${act}-${romans[sc[1]]}`,act,scene:romans[sc[1]],location:sc[2],blocks:[]};scenes.push(current);continue}
 if(!current)continue;
 const drama=/class="drama"/.test(m[2]);
 const speaker=drama?value.match(/^([A-Z][A-Z ’'\-]+)\.\n/):null;
 const body=speaker?value.slice(speaker[0].length):value;
 current.blocks.push({type:drama?'speech':'stage',speaker:speaker?.[1]??'',text:body,verse:body.includes('\n')});
}
function normalizedMap(raw){let flat='',map=[];for(let i=0;i<raw.length;i++){let c=raw[i].toLowerCase().replace(/[’‘]/g,"'");if(/\s/.test(c)){c=' ';if(flat.endsWith(' '))continue}flat+=c;map.push(i)}return {flat,map}}
let total=0;const failures=[];
for(const s of scenes){const e=editorial[s.id];if(!e)throw Error('Missing scene '+s.id);Object.assign(s,{title:e[0],summary:e[1],thread:e[2]});s.notes=[];
 for(const n of e[3]){const needle=normalizedMap(n[0]).flat;let found;
  for(let i=0;i<s.blocks.length;i++){const b=s.blocks[i];if(n[5]&&b.speaker!==n[5])continue;const {flat,map}=normalizedMap(b.text);const start=flat.indexOf(needle);if(start!==-1){if(flat.indexOf(needle,start+1)!==-1)failures.push(`Ambiguous anchor ${s.id}: ${n[0]}`);found={block:i,start:map[start],end:map[start+needle.length-1]+1};break}}
  if(!found){failures.push(`Missing anchor ${s.id}: ${n[0]}`);continue}
  const b=s.blocks[found.block];s.notes.push({id:`${s.id}-n${s.notes.length+1}`,author:EDITORIAL_AUTHOR,aiGenerated:true,quote:b.text.slice(found.start,found.end),title:n[1],tag:n[2],body:n[3],why:n[4],...found});
 }
 s.notes.sort((a,b)=>a.block-b.block||a.start-b.start);
 for(let i=1;i<s.notes.length;i++){const a=s.notes[i-1],b=s.notes[i];if(a.block===b.block&&a.end>b.start)failures.push(`Overlap ${s.id}: ${a.title} / ${b.title}`)}
 total+=s.notes.length;
}
if(failures.length){console.error(failures.join('\n'));process.exit(1)}
if(scenes.length!==20||scenes.map(s=>s.act).join(',')!=='1,1,1,2,2,2,2,2,2,2,2,2,3,3,3,3,3,4,4,5')throw Error('Incomplete play');
const out=path.join(root,'public');fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'play.json'),JSON.stringify(attachLaterContext({title:'The Merchant of Venice',source:'https://www.gutenberg.org/ebooks/1515',totalNotes:total,scenes,characters},'the-merchant-of-venice')));
fs.copyFileSync(path.join(root,'source.txt'),path.join(out,'source.txt'));
console.log(JSON.stringify({scenes:scenes.length,annotations:total,speeches:scenes.reduce((a,s)=>a+s.blocks.filter(b=>b.type==='speech').length,0),words:scenes.reduce((a,s)=>a+s.blocks.reduce((n,b)=>n+b.text.split(/\s+/).length,0),0),coverage:scenes.map(s=>`${s.id}: ${s.notes.length}`)}));

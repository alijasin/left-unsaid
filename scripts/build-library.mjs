import fs from 'node:fs';
import { catalogue, authors } from '../catalogue.mjs';
import { libraryNotes } from '../library-notes.mjs';
import { addEditorialNotes } from '../lib/editorial-build.mjs';
import { addOpeningNotes } from '../lib/opening-notes.mjs';
import { addTargetedNotes } from '../lib/targeted-notes.mjs';
import { readingSections } from '../public/reading-model.js';
import { attachLaterContext } from '../lib/later-context-build.mjs';
import {validateWork} from '../lib/work-validation.mjs';
import {introductions} from '../work-introductions.mjs';
import {annotationCoverage} from '../lib/annotation-coverage.mjs';
const roman = ['', 'I','II','III','IV','V'];
const decode = value => value.replace(/&#(x[\da-f]+|\d+);/gi,(_,v)=>String.fromCodePoint(v[0]==='x'?parseInt(v.slice(1),16):Number(v))).replace(/&([a-z]+);/gi,(_,n)=>({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',mdash:'—',ndash:'–',rsquo:'’',lsquo:'‘',ldquo:'“',rdquo:'”',hellip:'…',aelig:'æ',AElig:'Æ',eacute:'é'}[n]??`&${n};`));
const text = html => decode(html.replace(/\s+/g,' ').replace(/<br\s*\/?\s*>/gi,'\n').replace(/<[^>]+>/g,'')).split('\n').map(s=>s.trim()).join('\n').trim();
export function parsePlay(html, meta) {
  const scenes=[],characters=[];let started=false,act=0,current=null,casting=false,actLabel='Prologue';
  function addScene(number,location='',special='') {
    const id=`${act}-${special||number}`;
    if(scenes.some(s=>s.id===id))throw Error(meta.slug+': duplicate '+id);
    current={id,act,scene:number,actLabel,sceneLabel:special?special==='intro'?(act===0?actLabel:'Chorus'):special[0].toUpperCase()+special.slice(1):`Scene ${number}`,label:special?act===0||act===6?actLabel:`Act ${roman[act]} · ${special==='intro'?'Chorus':special}`:act===0?`Induction · Scene ${number}`:`Act ${roman[act]} · Scene ${number}`,title:special?special==='intro'?(act===0?actLabel:'Chorus'):actLabel:(location||`Scene ${number}`),location,summary:'',thread:'',blocks:[],notes:[]};scenes.push(current);
  }
  const source=html.slice(0,html.indexOf('*** END OF THE PROJECT GUTENBERG')<0?html.length:html.indexOf('*** END OF THE PROJECT GUTENBERG'));
  for(const match of source.matchAll(/<(h[23]|p)\b([^>]*)>([\s\S]*?)<\/\1>/g)) {
    const value=text(match[3]);if(!value)continue;
    if(match[1]!=='p') {
      if(/Dramatis Person/i.test(value)){casting=true;continue;}
      const a=value.match(/^ACT ([IVX]+)\.?$/i);
      if(a){started=true;casting=false;act=roman.indexOf(a[1].toUpperCase());actLabel=`Act ${roman[act]}`;current=null;continue;}
      if(/^(?:\[?THE )?PROLOGUE\]?\.?$/i.test(value)||/^INDUCTION\.?$/i.test(value)){started=true;casting=false;act=0;actLabel=/INDUCTION/i.test(value)?'Induction':'Prologue';current=null;if(actLabel==='Prologue')addScene(0,'','prologue');continue;}
      if(started&&/^\[?EPILOGUE\]?\.?$/i.test(value)){act=6;actLabel='Epilogue';current=null;addScene(0,'','epilogue');continue;}
      const sc=value.match(/^SCENE\s+([IVX]+)\.?\s*([\s\S]*)$/i);
      if(started&&sc){let number=0;for(let i=0;i<sc[1].length;i++){const v={I:1,V:5,X:10}[sc[1][i].toUpperCase()],next={I:1,V:5,X:10}[sc[1][i+1]?.toUpperCase()];number+=next>v?-v:v;}addScene(number,sc[2].replace(/^[.—\s]+/,''));}
      continue;
    }
    if(!started&&/^Enter (?:the )?(?:Prologue|Chorus|Rumour)/i.test(value)){started=true;casting=false;act=0;actLabel='Prologue';addScene(0,'','prologue');}
    if(casting&&!started){for(const line of value.split('\n')){const parts=line.split(',');const name=parts.shift().trim().replace(/\.$/,'');if(/^[A-ZÆ]/.test(name)&&name.length>1&&name.length<65)characters.push([name,parts.join(',').trim().replace(/\.$/,''),'']);}continue;}
    if(!started)continue;
    if(!current)addScene(0,'','intro');
    const speaker=value.match(/^([A-Z][A-Z ’'’\-]+)\.\n/);
    const stage=/class="(?:scenedesc|right|center|stage)/.test(match[2]);
    const speech=!stage&&!/^\[[\s\S]*\]$/.test(value);
    const body=speaker?value.slice(speaker[0].length):value;
    if(speech&&body.includes('\n')&&body.split('\n').some(line=>line.length>180)) {
      const groups=[];
      for(const line of body.split('\n')){const mode=line.length>180?'prose':'verse';if(groups.at(-1)?.mode===mode)groups.at(-1).lines.push(line);else groups.push({mode,lines:[line]});}
      groups.forEach((group,index)=>current.blocks.push({type:'speech',speaker:index===0?speaker?.[1]||'':'',text:group.lines.join('\n'),verse:group.mode==='verse'}));
    } else current.blocks.push({type:speech?'speech':'stage',speaker:speaker?.[1]||'',text:body,verse:body.includes('\n')});
  }
  const nonempty=scenes.filter(s=>s.blocks.length);
  const acts=new Set(nonempty.filter(s=>s.act>=1&&s.act<=5).map(s=>s.act));
  if(acts.size!==5||nonempty.reduce((n,s)=>n+s.blocks.filter(b=>b.type==='speech').length,0)<100)throw Error(meta.slug+': incomplete extraction');
  return {...meta,source:`https://www.gutenberg.org/ebooks/${meta.sourceId}`,sourceText:`/texts/${meta.slug}.txt`,totalNotes:0,scenes:nonempty,characters};
}
fs.mkdirSync('public/plays',{recursive:true});
const entries=[];
for(const meta of catalogue) {
  let play;
  if(meta.dataFile){if(!/^works\/[a-z0-9-]+\.json$/.test(meta.dataFile))throw Error('Invalid registered data path.');play={...validateWork(JSON.parse(fs.readFileSync(meta.dataFile,'utf8')),authors),...meta};}
  else if(meta.slug==='the-merchant-of-venice')play={...JSON.parse(fs.readFileSync('public/play.json','utf8')),...meta,sourceText:'/source.txt'};
  else {
    play=parsePlay(fs.readFileSync(`sources/shakespeare/${meta.slug}.html`,'utf8'),meta);
    const [anchor,body]=libraryNotes[meta.slug];
    const normal=s=>s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu,'').replace(/\s+/g,' ');
    let found=false;
    for(const scene of play.scenes)for(const [block,b]of scene.blocks.entries()){
      if(found||b.type!=='speech')continue;
      const needle=normal(anchor),flat=normal(b.text),at=flat.indexOf(needle);
      if(at<0)continue;
      // Whitespace in this edition has a one-to-one mapping after source extraction.
      let flattened='',map=[];for(let i=0;i<b.text.length;i++){let c=b.text[i].toLowerCase();if(!/[\p{L}\p{N}\s]/u.test(c))continue;if(/\s/.test(c)){c=' ';if(flattened.endsWith(' '))continue;}flattened+=c;map.push(i);}
      const index=flattened.indexOf(needle),start=map[index],end=map[index+needle.length-1]+1;
      scene.notes.push({id:`${meta.slug}-${scene.id}-n1`,block,start,end,quote:b.text.slice(start,end),title:'A first reading',tag:'',body,why:'',author:'AI-generated editorial annotation',aiGenerated:true});found=true;
    }
    if(!found)throw Error('Missing starter anchor: '+meta.slug+' / '+anchor);
    play.totalNotes=1;
  }
  if(meta.slug!=='the-merchant-of-venice')addEditorialNotes(play);
  addOpeningNotes(play);
  addTargetedNotes(play);
  play.totalNotes=play.scenes.reduce((n,s)=>n+(s.notes||=[]).length,0);
  play.opening=introductions[meta.slug]||play.opening||meta.description;
  play.sourceLabel=meta.sourceLabel||'Project Gutenberg, ebook '+meta.sourceId;
  attachLaterContext(play);
  fs.writeFileSync(`public/plays/${meta.slug}.json`,JSON.stringify(play));
  entries.push({...meta,opening:play.opening,source:play.source,sourceLabel:play.sourceLabel,translator:play.translator||null,scenes:play.scenes.length,readingSections:readingSections(play),words:play.scenes.reduce((n,s)=>n+s.blocks.reduce((n,b)=>n+b.text.split(/\s+/).length,0),0),totalNotes:play.totalNotes,editorialPassages:play.totalNotes?annotationCoverage(play).covered:0});
}
fs.writeFileSync('public/catalogue.json',JSON.stringify({authors,plays:entries}));
console.log(JSON.stringify({plays:entries.length,sections:entries.reduce((n,p)=>n+p.scenes,0),words:entries.reduce((n,p)=>n+p.words,0)}));

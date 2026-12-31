import fs from 'node:fs';
import {presentationFor} from '../lib/reading-presentation.mjs';
import {sourceLines} from '../public/annotation-anchors.js';
import {sceneLabel} from '../public/reading-model.js';
const catalogue=JSON.parse(fs.readFileSync('public/catalogue.json')),documents=[],audit=[];
for(const meta of catalogue.plays){
 const play=JSON.parse(fs.readFileSync('public/plays/'+meta.slug+'.json'));
 let units=0,prose=0,verse=0,stage=0,continuations=0;const issues=[];
 for(const scene of play.scenes)for(const [block,b] of scene.blocks.entries()){
  const display=presentationFor(play,scene,block);
  if(display.stage){stage++;if(b.type!=='stage')issues.push(scene.id+'/'+block+': dumb-show direction presented as stage action');continue;}
  const lines=sourceLines(b.text,b.verse);units+=lines.length;if(b.verse)verse++;else prose++;
  if(!b.speaker&&display.speaker)continuations++;
  for(const unit of lines)if(unit.end-unit.start>1200)throw Error('Oversized reading unit: '+meta.slug+'/'+scene.id+'/'+block);
  documents.push({play:meta.slug,author:meta.authorId,title:meta.title,scene:scene.id,sceneName:sceneLabel(scene),block,speaker:display.speaker,text:b.text,verse:b.verse});
  for(const note of scene.notes.filter(n=>n.block===block))documents.push({play:meta.slug,author:meta.authorId,title:meta.title,scene:scene.id,sceneName:sceneLabel(scene),block,start:note.start,end:note.end,text:b.text,search:[note.body,note.why].filter(Boolean).join(' '),kind:'Annotation'});
  if(play.genre!=='Novel'&&!b.speaker&&!display.speaker)issues.push(scene.id+'/'+block+': anonymous or embedded speaker label; retained as in source');
 }
 audit.push({slug:meta.slug,title:meta.title,sections:play.scenes.length,units,prose,verse,stage,continuations,issues});
}
fs.writeFileSync('public/search-index.json',JSON.stringify(documents));
fs.writeFileSync('public/text-audit.json',JSON.stringify(audit));
fs.mkdirSync('docs',{recursive:true});
fs.writeFileSync('docs/text-audit.md','# Text presentation audit\n\nAll works were checked section by section for source-preserving selection, long prose units, speaker continuations and stage directions. Verse keeps source breaks; prose uses bounded sentence/clause units. No published source block, ID or offset was changed. Counts describe presentation, not textual scholarship.\n\n| Work | Sections | Reading units | Prose blocks | Verse blocks | Continued turns | Findings |\n|---|---:|---:|---:|---:|---:|---|\n'+audit.map(a=>'| '+a.title+' | '+a.sections+' | '+a.units+' | '+a.prose+' | '+a.verse+' | '+a.continuations+' | '+(a.issues.length?a.issues.join('; '):'No long-unit or stage-label anomaly found')+' |').join('\n')+'\n\nHamlet’s Act III scene 2 dumb show is displayed as stage action while preserving its original source block. Continued turns retain the last explicit speaker for reference controls; embedded joint-speaker labels remain in the source text. This audit does not claim to resolve editorial differences between editions.\n');
console.log(JSON.stringify({works:audit.length,sections:audit.reduce((n,a)=>n+a.sections,0),searchableSpeeches:documents.length}));

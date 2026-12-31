import { editorialNotes, editorialConnections } from '../editorial-notes.mjs';
import {sourcePosition} from '../public/reading-model.js';
const roman=['','I','II','III','IV','V'];
function normalizedAnchor(text) {
 let flat='',map=[];
 for(let i=0;i<text.length;i++)if(/[\p{L}\p{N}]/u.test(text[i])){flat+=text[i].toLowerCase();map.push(i);}
 return {flat,map};
}
export function addEditorialNotes(play) {
 const errors=[];
 for(const [id,sceneId,anchor,body] of editorialNotes[play.slug]||[]) {
  const scene=play.scenes.find(s=>s.id===sceneId), needle=normalizedAnchor(anchor).flat, matches=[];
  for(const [block,b] of (scene?.blocks||[]).entries()) {
   if(b.type!=='speech')continue;
   const {flat,map}=normalizedAnchor(b.text), at=flat.indexOf(needle);
   if(at>=0)matches.push({block,start:map[at],end:map[at+needle.length-1]+1});
  }
  if(matches.length!==1){errors.push(`${play.slug}/${id}: ${matches.length} matches in ${sceneId} for ${anchor}`);continue;}
  const range=matches[0];
  scene.notes.push({id:`${play.slug}-${id}`, ...range, quote:scene.blocks[range.block].text.slice(range.start,range.end),body,title:'',tag:'',why:'',aiGenerated:true});
 }
 if(errors.length)throw Error(errors.join('\n'));
 const all=new Map(play.scenes.flatMap(scene=>scene.notes.map(note=>[note.id,{scene,note}])));
 const target=({scene,note})=>({play:play.slug,id:note.id,scene:scene.id,sceneName:scene.label||`Act ${roman[scene.act]} · Scene ${scene.scene}`,block:note.block,start:note.start,end:note.end,position:sourcePosition(scene,note.block,note.end),quote:note.quote});
 for(const [left,right] of editorialConnections[play.slug]||[]) {
  const a=all.get(`${play.slug}-${left}`),b=all.get(`${play.slug}-${right}`);
  if(!a||!b)throw Error('Unknown connected note: '+play.slug+'/'+left+'/'+right);
  (a.note.related??=[]).push(target(b));(b.note.related??=[]).push(target(a));
 }
 for(const scene of play.scenes)scene.notes.sort((a,b)=>a.block-b.block||a.start-b.start);
 play.totalNotes=play.scenes.reduce((sum,scene)=>sum+scene.notes.length,0);
 return play;
}

import {searchLibrary} from './library-search.mjs';
import {searchCatalogue} from './catalogue-search.mjs';
import {communityConfigured,withCommunityDatabase} from './community-db.js';
import {searchReaderNotes} from './community-store.js';
import {searchPublicReaders} from './public-reader.js';
import {getPlay,getPlayMeta} from './play-catalogue.js';
import {sceneLabel} from '../public/reading-model.js';

export async function searchEverything(query,{play,author}={}) {
 const q=String(query||'').trim().slice(0,120),metadata=searchCatalogue(q,{play,author});
 let readerNotes=[],readers=[],communityUnavailable=false;
 if(q.length>=2&&communityConfigured()){
  const outcomes=await Promise.allSettled([
   withCommunityDatabase(db=>searchReaderNotes(db,q,play)),
   searchPublicReaders({query:q,limit:8})
  ]);
  if(outcomes[0].status==='fulfilled')readerNotes=outcomes[0].value.filter(n=>!author||getPlayMeta(n.play_slug)?.authorId===author).flatMap(n=>{
   const work=getPlay(n.play_slug),section=work?.scenes.find(s=>s.id===n.scene);
   if(!section)return [];
   return [{play:n.play_slug,title:work.title,scene:n.scene,sceneName:sceneLabel(section),block:n.block_index,start:n.start_offset,end:n.end_offset,quote:n.quote,annotation:n.id,kind:'Reader note'}];
  });
  if(outcomes[1].status==='fulfilled')readers=outcomes[1].value;
  communityUnavailable=outcomes.some(outcome=>outcome.status==='rejected');
 }
 return {...metadata,readers,results:[...readerNotes,...searchLibrary(q,{play,author,limit:Math.max(0,40-readerNotes.length)})],communityUnavailable};
}

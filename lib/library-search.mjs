import fs from 'node:fs';
import {sourceLines} from '../public/annotation-anchors.js';
let index;
export function normalizeSearch(text){return text.toLowerCase().replace(/[‘’]/g,"'").replace(/\s/g,' ');}
export function searchLibrary(query,{play,author,limit=40}={}){
 const q=normalizeSearch(String(query||'').trim().slice(0,120));if(q.length<2)return [];
 index??=JSON.parse(fs.readFileSync('public/search-index.json','utf8'));
 const results=[];
 for(const doc of index){if(play&&doc.play!==play||author&&doc.author!==author)continue;
  const at=normalizeSearch(doc.search||doc.text).indexOf(q);if(at<0)continue;
  let start=doc.start,end=doc.end;
  if(doc.kind!=='Annotation'){const units=sourceLines(doc.text,doc.verse).filter(line=>line.end>at&&line.start<at+q.length);start=units[0]?.start??at;end=units.at(-1)?.end??Math.min(doc.text.length,at+q.length);if(end-start>1200){start=at;end=Math.min(doc.text.length,at+q.length);}}
  results.push({...doc,text:undefined,search:undefined,verse:undefined,start,end,quote:doc.text.slice(start,end),excerpt:doc.kind==='Annotation'?doc.search.slice(Math.max(0,at-45),at+q.length+100):undefined,kind:doc.kind||'Play text'});
  if(results.length>=limit)break;
 }
 return results;
}

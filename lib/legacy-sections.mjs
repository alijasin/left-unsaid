import {hasSectionPages,resolveSection,sectionPath} from './featured-sections.mjs';

// Only redirect URLs that resolve to an actual source section.
export function legacySectionDestination(slug,kind,key,getPlay){
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug||''))return null;
 const play=getPlay(slug);if(!play)return null;
 let scene=null;
 if(kind==='scenes'){
  const match=/^act-([1-9]\d?)-scene-([1-9]\d{0,2})$/.exec(key||'');
  if(match)scene=play.scenes.find(s=>s.act===Number(match[1])&&s.scene===Number(match[2])&&!/intro|prologue|epilogue/.test(s.id));
  else if(/^section-[1-9]\d{0,3}$/.test(key||''))scene=resolveSection(play.scenes,key)?.scene;
 }else if(kind==='acts'){
  const match=/^act-([1-9]\d?)$/.exec(key||'');
  if(match)scene=play.scenes.find(s=>s.act===Number(match[1]));
 }
 if(!scene)return null;
 return hasSectionPages(slug)?sectionPath(slug,scene):'/plays/'+slug+'#'+scene.id;
}

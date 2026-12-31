export const featuredWorks=[
  "romeo-and-juliet",
  "hamlet",
  "macbeth",
  "the-merchant-of-venice",
  "othello",
  "king-lear",
  "the-tempest",
  "a-midsummer-nights-dream",
  "pride-and-prejudice",
  "the-importance-of-being-earnest"
];
const featured=new Set(featuredWorks);
export function hasSectionPages(slug){return featured.has(slug);}
export function sectionKey(scene){return scene.id==='0-prologue'?'prologue':scene.id;}
export function sectionLabel(scene){
 if(scene.label)return scene.label;
 if(scene.sceneLabel&&scene.actLabel)return scene.actLabel+' · '+scene.sceneLabel;
 const roman=['','I','II','III','IV','V','VI','VII','VIII','IX','X'];
 return scene.act&&scene.scene?('Act '+(roman[scene.act]||scene.act)+' · Scene '+scene.scene):scene.title||scene.id;
}
export function sectionPath(slug,scene){return '/plays/'+slug+'/sections/'+sectionKey(scene);}
export function resolveSection(scenes,key){
 const exact=scenes.find(s=>sectionKey(s)===key);
 if(exact)return {scene:exact,canonical:sectionKey(exact)};
 const match=/^section-([1-9]\d{0,3})$/.exec(key);
 const scene=match?scenes[Number(match[1])-1]:null;
 return scene?{scene,canonical:sectionKey(scene)}:null;
}

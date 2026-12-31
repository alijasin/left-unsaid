// Resolve against the loaded edition, never against a destination supplied as a URL.
export function resolvePassage(play,target) {
 if(!target||target.play!==play.slug)return null;
 const sceneIndex=play.scenes.findIndex(s=>s.id===target.scene),scene=play.scenes[sceneIndex];
 const {block,start,end}=target;
 if(![block,start,end].every(Number.isInteger)||!scene)return null;
 const speech=scene.blocks[block];
 if(speech?.type!=='speech'||start<0||end<=start||end>speech.text.length||end-start>1200)return null;
 return {sceneIndex,block,start,end,id:scene.notes.find(n=>n.id===target.id&&n.block===block&&n.start===start&&n.end===end)?.id};
}

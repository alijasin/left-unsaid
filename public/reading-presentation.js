import {sourceDisplayOverride} from './source-display.js';
// Presentation metadata never changes published block text or source offsets.
function basePresentationFor(play,scene,index){
 const block=scene.blocks[index];
 if(play.slug==='hamlet'&&scene.id==='3-2'&&index===53)return {stage:true,speaker:''};
 if(block.type!=='speech')return {stage:true,speaker:''};
 if(play.genre==='Novel')return {stage:false,speaker:''};
 const embedded=block.text.match(/^((?:\d+ )?[A-Z][A-Z ’'-]+)(?:\.\s|\n)/);
 if(embedded)return {stage:false,speaker:embedded[1]};
 const joint=block.text.match(/^([A-Z][A-Z ’'-]+(?: and [A-Z][A-Z ’'-]+)+)\.\s/);
 if(joint)return {stage:false,speaker:joint[1]};
 if(block.speaker)return {stage:false,speaker:block.speaker};
 for(let i=index-1;i>=0;i--){const b=scene.blocks[i];if(b.speaker)return {stage:false,speaker:b.speaker};const label=b.type==='speech'&&b.text.match(/^((?:\d+ )?[A-Z][A-Z ’'-]+)(?:\.\s|\n)/);if(label)return {stage:false,speaker:label[1]};}
 return {stage:false,speaker:/prologue|chorus/i.test(scene.label||'')?'CHORUS':/epilogue/i.test(scene.label||'')?'EPILOGUE':/song|singing/i.test(scene.blocks.slice(0,index).filter(b=>b.type==='stage').map(b=>b.text).join(' '))?'SINGERS':''};
}

export function presentationFor(play,scene,index){
 const block=scene.blocks[index],override=sourceDisplayOverride(play.slug,scene.id,index,block.text);
 if(override?.direction)return {stage:false,direction:true,speaker:'',verse:false};
 return {...basePresentationFor(play,scene,index),verse:override?.verse??block.verse};
}

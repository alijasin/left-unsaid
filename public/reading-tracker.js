import {sceneSize,sourcePosition,readingEligibility,resumeTarget} from './reading-model.js';

// Samples settled text, never mouse movement or a continuous scroll stream.
export function startReadingTracker(play,{getScene,restore,canRestore}){
 let rows=[],ready=false,restoreAttempted=false,interacted=false,scrollAt=Date.now(),sceneAt=Date.now(),ending={endSince:null},lastSent='',lastSampleAt=0;
 const touch=()=>{interacted=true;},scroll=()=>{scrollAt=Date.now();};
 function data(event){
  rows=event.detail.rows||[];ready=event.detail.ready;
  const status=document.getElementById('save-status');if(status)status.textContent=event.detail.error?'Reading progress sync pending':event.detail.userId?'Reading progress syncs to your account':'Reading progress saved on this browser';
  if(!ready||restoreAttempted)return;restoreAttempted=true;
  if(!interacted&&canRestore){
   const target=resumeTarget(play,rows,location.href)||((event.detail.userId||rows.some(r=>r.play===play.slug))?{play:play.slug,scene:play.scenes[0].id,block:0,offset:0,startOnly:true}:null);
   if(target)restore(target);
  }
 }
 function change(){sceneAt=Date.now();ending={endSince:null};lastSent='';lastSampleAt=0;scrollAt=Date.now();}
 function cursor(scene){
  const passage=document.getElementById('passage'),bounds=passage.getBoundingClientRect(),nav=document.querySelector('.scene-bar')?.getBoundingClientRect();
  const top=Math.max(85,nav?.bottom||0),y=Math.max(top+20,Math.min(innerHeight*.38,bounds.bottom-10));
  if(bounds.top>innerHeight-50||bounds.bottom<top+20)return null;
  let section=[...passage.children].find(e=>{const r=e.getBoundingClientRect();return r.top<=y&&r.bottom>=y;});
  if(!section)section=[...passage.children].find(e=>e.getBoundingClientRect().top>=y);
  if(!section)return null;
  const block=Number(section.id.replace('block-','')),source=scene.blocks[block];if(!source)return null;
  const body=section.querySelector('.speech-text');let offset=0;
  if(body){
   const rect=body.getBoundingClientRect(),x=Math.min(rect.right-4,rect.left+25),lineY=Math.max(rect.top+3,Math.min(rect.bottom-3,y));
   const caret=document.caretPositionFromPoint?.(x,lineY),range=caret?null:document.caretRangeFromPoint?.(x,lineY),node=caret?.offsetNode||range?.startContainer,index=caret?.offset??range?.startOffset;
   if(node&&body.contains(node)){const preceding=document.createRange();preceding.selectNodeContents(body);preceding.setEnd(node,index);offset=Math.min(source.text.length,preceding.toString().length);}
  }
  return {block,offset,position:sourcePosition(scene,block,offset),total:sceneSize(scene),ending:bounds.bottom<=innerHeight-24&&bounds.bottom>top+20};
 }
 function tick(){
  if(!ready)return;
  const scene=getScene(),now=Date.now(),sample=cursor(scene);
  ending=readingEligibility(ending,{now,visible:!document.hidden,focused:document.hasFocus(),settled:Boolean(sample)&&now-scrollAt>=1800&&now-sceneAt>=2500,ending:sample?.ending,panelOpen:Boolean(document.querySelector('#reader.community-active')||document.getElementById('library')?.open)});
  if(!sample||!ending.eligible)return;
  const previous=rows.find(r=>r.play===play.slug&&r.scene===scene.id),completed=Boolean(previous?.completed||ending.completed),revision=previous?.revision||0;
  const last=scene.blocks.length-1,location=ending.completed?{block:last,offset:scene.blocks[last].text.length,position:sample.total-1}:sample;
  const signature=[scene.id,location.block,location.offset,completed,revision].join(':');
  if(signature===lastSent||now-lastSampleAt<4000&&!ending.completed)return;
  lastSent=signature;lastSampleAt=now;
  document.dispatchEvent(new CustomEvent('margin:progress-sample',{detail:{play:play.slug,scene:scene.id,block:location.block,offset:location.offset,position:location.position,total:sample.total,furthest:completed?sample.total:location.position,completed,revision}}));
 }
 document.addEventListener('margin:progress-data',data);document.addEventListener('margin:scene',change);
 for(const name of ['pointerdown','keydown','touchstart','wheel'])window.addEventListener(name,touch,{passive:true});
 window.addEventListener('scroll',scroll,{passive:true});const timer=setInterval(tick,1000);
 document.dispatchEvent(new Event('margin:reading-ready'));
 return ()=>{clearInterval(timer);document.removeEventListener('margin:progress-data',data);document.removeEventListener('margin:scene',change);window.removeEventListener('scroll',scroll);for(const name of ['pointerdown','keydown','touchstart','wheel'])window.removeEventListener(name,touch);};
}

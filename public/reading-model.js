export const progressKey = row => row.play+':'+row.scene;
export function sceneSize(scene){return scene.blocks.reduce((sum,block)=>sum+block.text.length+1,0);}
export function sceneLabel(scene){return scene.label||'Act '+['','I','II','III','IV','V'][scene.act]+' · Scene '+scene.scene;}
export function readingSections(play){return play.readingSections||play.scenes.map(scene=>({id:scene.id,name:sceneLabel(scene),total:sceneSize(scene)}));}
export function sourcePosition(scene,block,offset){return scene.blocks.slice(0,block).reduce((n,b)=>n+b.text.length+1,0)+offset;}
export function positionAnchor(scene,position){
 let remaining=Math.max(0,Math.min(sceneSize(scene),position));
 for(let block=0;block<scene.blocks.length;block++){
  const length=scene.blocks[block].text.length;
  if(remaining<=length||block===scene.blocks.length-1)return {block,offset:Math.min(length,remaining)};
  remaining-=length+1;
 }
 return {block:0,offset:0};
}
export function readingPercent(row){return row?.completed?100:Math.min(99,Math.max(0,Math.floor((row?.furthest||0)/(row?.total||1)*100)));}
export function positionPercent(row){return Math.min(99,Math.max(0,Math.floor((row?.position||0)/(row?.total||1)*100)));}
export function mergeReading(current,next){
 if(!current||next.revision>current.revision)return {...next};
 if(next.revision<current.revision)return current;
 const latest=Date.parse(current.lastReadAt)>Date.parse(next.lastReadAt)?current:next;
 return {...latest,furthest:Math.max(current.furthest,next.furthest),completed:current.completed||next.completed};
}
export function readingGroups(rows,catalogue){
 return catalogue.plays.map(play=>{
  const sections=readingSections(play),records=rows.filter(row=>row.play===play.slug),byScene=new Map(records.map(row=>[row.scene,row]));
  const latest=records.filter(row=>row.lastReadAt).sort((a,b)=>Date.parse(b.lastReadAt)-Date.parse(a.lastReadAt))[0];
  const total=sections.reduce((n,s)=>n+s.total,0),amount=sections.reduce((n,s)=>n+(byScene.get(s.id)?.completed?s.total:Math.min(s.total,byScene.get(s.id)?.furthest||0)),0);
  const completed=sections.filter(s=>byScene.get(s.id)?.completed).length;
  return {play,sections,records,latest,completed,amount,percent:completed===sections.length?100:Math.min(99,Math.floor(amount/(total||1)*100)),started:Boolean(latest)||records.some(row=>row.completed||row.furthest>0)};
 }).filter(group=>group.started).sort((a,b)=>(Date.parse(b.latest?.lastReadAt||0)||0)-(Date.parse(a.latest?.lastReadAt||0)||0));
}
export function continueReading(play,rows){
 const sections=readingSections(play),records=rows.filter(row=>row.play===play.slug),latest=records.filter(row=>row.lastReadAt).sort((a,b)=>Date.parse(b.lastReadAt)-Date.parse(a.lastReadAt))[0];
 if(!latest)return null;
 if(!latest.completed||latest.position<latest.total*.95)return latest;
 const byScene=new Map(records.map(row=>[row.scene,row])),index=sections.findIndex(s=>s.id===latest.scene);
 const next=sections.slice(index+1).find(s=>!byScene.get(s.id)?.completed)||sections.find(s=>!byScene.get(s.id)?.completed);
 return next?(byScene.get(next.id)||{play:play.slug,scene:next.id,block:0,offset:0,position:0,furthest:0,total:next.total,completed:false,revision:0}):null;
}
export const readingHref=row=>'/plays/'+encodeURIComponent(row.play)+'?resume=1'+(Number.isInteger(row.position)&&row.position>=0?'&at='+row.position:'')+'#'+encodeURIComponent(row.scene);

// Explicit Continue links carry their position, so a slow sync cannot send them to the scene opening.
export function resumeTarget(play,rows,url){
 const address=new URL(url,'https://margin.invalid'),requested=address.searchParams.get('resume')==='1'&&decodeURIComponent(address.hash.slice(1));
 if(!requested)return continueReading(play,rows);
 const section=play.scenes.find(scene=>scene.id===requested);if(!section)return null;
 const at=address.searchParams.get('at');
 if(at!==null&&/^\d+$/.test(at)&&Number.isSafeInteger(Number(at))&&Number(at)<=sceneSize(section)){
  return {play:play.slug,scene:requested,...positionAnchor(section,Number(at)),position:Number(at)};
 }
 return rows.find(row=>row.play===play.slug&&row.scene===requested)||{play:play.slug,scene:requested,block:0,offset:0};
}

// Shared eligibility logic keeps fast scrolling, background tabs and notes from finishing scenes.
export function readingEligibility(state,input){
 const {now,visible,focused,settled,ending,panelOpen}=input;
 if(!visible||!focused||!settled)return {endSince:null,eligible:false,completed:false};
 const endSince=ending&&!panelOpen?(state.endSince??now):null;
 return {endSince,eligible:true,completed:endSince!==null&&now-endSince>=6000};
}

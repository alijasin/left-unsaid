import { CommunityError,requirePlay,requireScene } from './community-validation.js';
import { consumeLimit } from './community-store.js';
import { sceneSize,sceneLabel,sourcePosition,positionAnchor } from '../public/reading-model.js';
export function validateReading(input,manual=false){
 const play=requirePlay(input.play),scene=requireScene(input.scene,play.slug),total=sceneSize(scene);
 if(manual){
  if(!['position','read','reset'].includes(input.action))throw new CommunityError('Choose how to update this scene.');
  if(input.action==='position'&&(!Number.isInteger(input.position)||input.position<0||input.position>total))throw new CommunityError('Choose a position within this scene.');
  const position=input.action==='read'?total:input.action==='reset'?0:input.position;
  return {play:play.slug,scene:scene.id,total,position,...positionAnchor(scene,position),completed:input.action==='read',action:input.action};
 }
 const {block,offset,completed,revision}=input;
 if(![block,offset,revision].every(Number.isInteger)||block<0||!scene.blocks[block]||offset<0||offset>scene.blocks[block].text.length||revision<0||revision>1000000||typeof completed!=='boolean')throw new CommunityError('Choose a valid reading position.');
 const position=sourcePosition(scene,block,offset),furthest=input.furthest??position;
 if(!Number.isInteger(furthest)||furthest<0||furthest>total)throw new CommunityError('Choose a valid reading extent.');
 const observed=new Date(input.observedAt||Date.now()),observedAt=Number.isFinite(observed.getTime())?new Date(Math.min(Date.now(),observed.getTime())):new Date();
 return {play:play.slug,scene:scene.id,block,offset,position,furthest:Math.max(position,furthest),total,completed,revision,observedAt};
}
function dto(row){
 const scene=requireScene(row.scene,row.play_slug),total=sceneSize(scene);
 return {play:row.play_slug,scene:row.scene,sceneName:sceneLabel(scene),block:row.block_index,offset:row.text_offset,position:sourcePosition(scene,row.block_index,row.text_offset),furthest:row.furthest,total,completed:row.completed,revision:row.revision,lastReadAt:row.last_read_at,updatedAt:row.updated_at};
}
export async function readProgress(db,userId){
 const {rows}=await db.query('SELECT * FROM reader_progress WHERE user_id=$1 ORDER BY last_read_at DESC,play_slug,scene',[userId]);
 return rows.map(dto);
}
export async function saveProgress(db,userId,input,manual=false){
 await consumeLimit(db,userId,'reading-progress',90,60);
 const key=[userId,input.play,input.scene];
 // Seed then lock one owner-scoped row. Revisions prevent queued automatic saves undoing a correction.
 await db.query('INSERT INTO reader_progress(user_id,play_slug,scene,block_index,text_offset) VALUES($1,$2,$3,0,0) ON CONFLICT DO NOTHING',key);
 const {rows}=await db.query('SELECT * FROM reader_progress WHERE user_id=$1 AND play_slug=$2 AND scene=$3 FOR UPDATE',key);
 const previous=rows[0];
 if(!manual&&previous.revision!==input.revision)return {conflict:true,progress:dto(previous)};
 const furthest=manual?input.position:Math.max(previous.furthest,input.furthest,input.completed?input.total:0);
 const completed=manual?input.completed:previous.completed||input.completed;
 const delayed=!manual&&previous.last_read_at&&input.observedAt<new Date(previous.last_read_at);
 const lastReadAt=manual?(input.action==='reset'?null:new Date()):delayed?previous.last_read_at:input.observedAt;
 const result=await db.query(`UPDATE reader_progress SET block_index=$4,text_offset=$5,furthest=$6,completed=$7,revision=$8,last_read_at=$9,updated_at=CURRENT_TIMESTAMP WHERE user_id=$1 AND play_slug=$2 AND scene=$3 RETURNING *`,[...key,delayed?previous.block_index:input.block,delayed?previous.text_offset:input.offset,furthest,completed,previous.revision+(manual?1:0),lastReadAt]);
 return {progress:dto(result.rows[0])};
}

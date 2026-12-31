import {createHash} from 'node:crypto';

// A reserved application identity, never an authentication account.
export const EDITORIAL_USER='left-unsaid-editorial';
export const EDITORIAL_NAME='Left Unsaid';
export const EDITORIAL_ABOUT='AI-assisted editorial interpretations from Left Unsaid.';
export function editorialId(key){
 const bytes=createHash('sha256').update('left-unsaid/editorial/v1/'+key).digest().subarray(0,16);
 bytes[6]=(bytes[6]&15)|0x50;bytes[8]=(bytes[8]&63)|0x80;
 const h=bytes.toString('hex');return [h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join('-');
}
export function editorialRow(play,scene,note){
 const body=[note.body,note.why].filter(Boolean).join('\n\n');
 if(typeof note.id!=='string'||typeof note.quote!=='string'||!note.quote.length||note.quote.length>1200||body.length<10||body.length>3000)return null;
 const block=scene.blocks[note.block];
 if(!block||block.text.slice(note.start,note.end)!==note.quote)return null;
 return [editorialId([play.slug,scene.id,note.id].join('/')),scene.id,note.block,note.start,note.end,note.quote,body,EDITORIAL_USER,EDITORIAL_NAME,play.slug,note.id];
}

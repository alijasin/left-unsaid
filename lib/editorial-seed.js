import {catalogue} from '../catalogue.mjs';
import {getPlay} from './play-catalogue.js';
import {EDITORIAL_USER,editorialId,editorialRow} from './editorial-identity.js';

// Increment when new source notes should be published. Existing rows and votes stay intact.
const VERSION='editorial-v4';
const REVISED_NOTES=new Set(["the-merchant-of-venice-focused-15","hamlet-focused-32","pride-and-prejudice-focused-20","pride-and-prejudice-focused-34"]);
// Update only the explicitly reviewed editorial bodies. Votes and moderation state remain untouched.
export async function refreshEditorialRevisions(db,rows){
 for(const row of rows){
  if(row[7]!==EDITORIAL_USER||!REVISED_NOTES.has(row[10]))continue;
  await db.query('UPDATE community_annotations SET body=$2 WHERE id=$1 AND author_id=$3 AND source_note_id=$4',[row[0],row[6],row[7],row[10]]);
 }
}
export async function seedEditorial(db){
 const done=await db.query('SELECT version FROM editorial_seed_versions WHERE version=$1',[VERSION]);
 if(done.rowCount)return;
 let batch=[],revisions=[],skipped=0;
 async function flush(){
  if(!batch.length)return;
  const values=batch.flat(),groups=batch.map((_,i)=>'('+Array.from({length:11},(_,j)=>'$'+(i*11+j+1)).join(',')+')');
  await db.query('INSERT INTO community_annotations(id,scene,block_index,start_offset,end_offset,quote,body,author_id,author_name,play_slug,source_note_id) VALUES '+groups.join(',')+' ON CONFLICT(id) DO NOTHING',values);
  batch=[];
 }
 for(const meta of catalogue){
  const play=getPlay(meta.slug);if(!play)continue;
  for(const scene of play.scenes)for(const note of scene.notes||[]){
   const row=editorialRow(play,scene,note);if(!row){skipped++;continue;}
   if(REVISED_NOTES.has(note.id))revisions.push(row);
   batch.push(row);if(batch.length===150)await flush();
  }
 }
 await flush();
 await refreshEditorialRevisions(db,revisions);
 await db.query('INSERT INTO public_reader_profiles(user_id,public_id) VALUES($1,$2) ON CONFLICT(user_id) DO NOTHING',[EDITORIAL_USER,editorialId('public-profile')]);
 await db.query('INSERT INTO editorial_seed_versions(version) VALUES($1) ON CONFLICT DO NOTHING',[VERSION]);
 if(skipped)console.warn('Skipped '+skipped+' editorial notes with invalid source coordinates or length.');
}

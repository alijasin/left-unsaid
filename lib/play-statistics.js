import {annotationCoverage} from './annotation-coverage.mjs';

export const readingWindowDays=30;

export async function loadPlayStatistics(db,now=new Date()){
 const day=date=>date.toISOString().slice(0,10);
 const start=day(new Date(now.getTime()-(readingWindowDays-1)*86400000));
 // Deduplicate daily browser activity in PostgreSQL. Only the per-play totals leave it.
 const visits=await db.query(`SELECT play_slug,COUNT(*) AS visits FROM (
  SELECT DISTINCT play_slug,day,visitor_hash FROM site_activity
  WHERE kind='reading' AND play_slug IS NOT NULL AND day BETWEEN $1::date AND $2::date
 ) AS daily_reading GROUP BY play_slug`,[start,day(now)]);
 const notes=await db.query("SELECT play_slug,scene,block_index,start_offset,end_offset,status FROM community_annotations WHERE status='visible'");
 return {visits:visits.rows,notes:notes.rows};
}

export function playStatistics(plays,rows,getPlay){
 const visits=new Map(rows.visits.map(row=>[row.play_slug,Number(row.visits)]));
 const notes=new Map();
 for(const row of rows.notes){
  if(row.status!=='visible')continue;
  if(!notes.has(row.play_slug))notes.set(row.play_slug,[]);
  notes.get(row.play_slug).push(row);
 }
 return Object.fromEntries(plays.map(play=>[
  play.slug,
  {
   readingVisits:visits.get(play.slug)||0,
   annotatedPassages:notes.has(play.slug)?annotationCoverage(getPlay(play.slug),notes.get(play.slug)).covered:play.editorialPassages
  }
 ]));
}

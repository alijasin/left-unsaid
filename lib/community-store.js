import { randomUUID } from 'node:crypto';
import {voteCountsSQL} from './vote-counts.js';
import { DEFAULT_PLAY, getPlayMeta } from './play-catalogue.js';
import { CommunityError,validateAnnotationBody } from './community-validation.js';

export async function consumeLimit(client, userId, action, limit, seconds, now = new Date()) {
  // Atomic upsert survives concurrent requests and different Vercel instances.
  const cutoff = new Date(now.getTime() - seconds * 1000);
  const result = await client.query(`INSERT INTO community_rate_limits(user_id,action,window_start,count) VALUES($1,$2,$3,1)
    ON CONFLICT(user_id,action) DO UPDATE SET
    count=CASE WHEN community_rate_limits.window_start <= $4 THEN 1 ELSE community_rate_limits.count+1 END,
    window_start=CASE WHEN community_rate_limits.window_start <= $4 THEN $3 ELSE community_rate_limits.window_start END
    RETURNING count`, [userId, action, now, cutoff]);
  if (result.rows[0].count > limit) throw new CommunityError('A little too fast. Please try again later.', 429);
}
export function annotationDTO(row, viewerId) {
  return { id: row.id, play: row.play_slug || DEFAULT_PLAY, playTitle: getPlayMeta(row.play_slug || DEFAULT_PLAY)?.title, scene: row.scene, block: row.block_index, start: row.start_offset, end: row.end_offset,
    quote: row.quote, body: row.body, ...(row.gif ? {gif:row.gif} : {}), author: row.author_name, own: row.author_id === viewerId,
    editorial: Boolean(row.source_note_id), score: Number(row.score || 0), upvotes:Number(row.upvotes||0), downvotes:Number(row.downvotes||0), vote: Number(row.vote || 0), status: row.status,
    editLocked: Boolean(row.first_upvoted_at), createdAt: row.created_at, updatedAt: row.updated_at };
}
export async function listAnnotations(client, { scene, viewerId = null, anchor = null, offset = 0, play = DEFAULT_PLAY }) {
  // Build the optional range predicate explicitly. This also keeps unanchored
  // queries simple for PostgreSQL and the in-memory test database.
  const params=[scene,viewerId,play],countParams=[scene,play];
  let filter="a.scene=$1 AND a.play_slug=$3 AND a.status='visible'";
  let countFilter="a.scene=$1 AND a.play_slug=$2 AND a.status='visible'";
  if(anchor){
    params.push(anchor.block,anchor.start,anchor.end);
    countParams.push(anchor.block,anchor.start,anchor.end);
    filter+=" AND a.block_index=$4 AND a.start_offset<$6 AND a.end_offset>$5";
    countFilter+=" AND a.block_index=$3 AND a.start_offset<$5 AND a.end_offset>$4";
  }
  const count=await client.query('SELECT COUNT(*) AS total FROM community_annotations a WHERE '+countFilter,countParams);
  params.push(offset);
  const {rows}=await client.query(`SELECT a.*, COALESCE(totals.score,0) AS score,COALESCE(totals.upvotes,0) AS upvotes,COALESCE(totals.downvotes,0) AS downvotes, COALESCE(mine.value,0) AS vote
    FROM community_annotations a
    LEFT JOIN (${voteCountsSQL}) totals ON totals.annotation_id=a.id
    LEFT JOIN community_votes mine ON mine.annotation_id=a.id AND mine.user_id=$2
    WHERE ${filter} ORDER BY score DESC, a.created_at DESC, a.id DESC LIMIT 30 OFFSET $${params.length}`,params);
  const anchors=await client.query("SELECT block_index,start_offset,end_offset,COUNT(*) AS count FROM community_annotations WHERE scene=$1 AND play_slug=$2 AND status='visible' AND source_note_id IS NULL GROUP BY block_index,start_offset,end_offset ORDER BY block_index,start_offset,end_offset LIMIT 2000",[scene,play]);
  const hidden=await client.query("SELECT source_note_id FROM community_annotations WHERE scene=$1 AND play_slug=$2 AND source_note_id IS NOT NULL AND status<>'visible'",[scene,play]);
  return {hiddenEditorialIds:hidden.rows.map(row=>row.source_note_id),annotations:rows.map(row=>annotationDTO(row,viewerId)),total:Number(count.rows[0].total),
    anchors:anchors.rows.map(row=>({block:row.block_index,start:row.start_offset,end:row.end_offset,count:Number(row.count)}))};
}
export async function createAnnotation(client, userId, author, input) {
  await consumeLimit(client, userId, 'annotate', 25, 600);
  await consumeLimit(client, userId, 'annotate-day', 150, 86400);
  const { rows } = await client.query(`INSERT INTO community_annotations(id,scene,block_index,start_offset,end_offset,quote,body,author_id,author_name,play_slug,gif)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`, [randomUUID(), input.scene, input.block, input.start, input.end, input.quote, input.body, userId, author, input.play || DEFAULT_PLAY, input.gif ?? null]);
  return annotationDTO(rows[0], userId);
}
async function getAnnotation(client, id) {
  const { rows } = await client.query('SELECT * FROM community_annotations WHERE id=$1 FOR UPDATE', [id]);
  if (!rows[0] || rows[0].status === 'deleted') throw new CommunityError('Annotation not found.', 404);
  return rows[0];
}
export async function publicAnnotation(client,id,viewerId=null){
 const {rows}=await client.query(`SELECT a.*,COALESCE(t.score,0) AS score,COALESCE(t.upvotes,0) AS upvotes,COALESCE(t.downvotes,0) AS downvotes,COALESCE(v.value,0) AS vote FROM community_annotations a LEFT JOIN (${voteCountsSQL}) t ON t.annotation_id=a.id LEFT JOIN community_votes v ON v.annotation_id=a.id AND v.user_id=$2 WHERE a.id=$1 AND a.status='visible'`,[id,viewerId]);
 if(!rows[0])throw new CommunityError('This annotation is unavailable.',404);
 return annotationDTO(rows[0],viewerId);
}
export async function searchReaderNotes(client,query,play=null){
 const pattern='%'+query.replace(/[\\%_]/g,character=>'\\'+character)+'%';
 const {rows}=await client.query("SELECT id,play_slug,scene,block_index,start_offset,end_offset,quote,body FROM community_annotations WHERE status='visible' AND source_note_id IS NULL AND body ILIKE $1 AND ($2::text IS NULL OR play_slug=$2) ORDER BY created_at DESC LIMIT 20",[pattern,play]);
 return rows;
}
export async function editAnnotation(client, id, userId, body, selection) {
  const row = await getAnnotation(client, id);
  if (row.author_id !== userId) throw new CommunityError('Only the author can edit this annotation.', 403);
  if (row.first_upvoted_at) throw new CommunityError('This annotation is locked because another reader has upvoted it. You can still delete it.', 409);
  const gif = selection === undefined ? row.gif : selection;
  const text = validateAnnotationBody(body,gif);
  await consumeLimit(client, userId, 'edit', 20, 600);
  const result = await client.query('UPDATE community_annotations SET body=$1,gif=$2,updated_at=CURRENT_TIMESTAMP WHERE id=$3 RETURNING *', [text, gif ?? null, id]);
  return annotationDTO(result.rows[0], userId);
}
export async function deleteAnnotation(client, id, userId) {
  const row = await getAnnotation(client, id);
  if (row.author_id !== userId) throw new CommunityError('Only the author can delete this annotation.', 403);
  await consumeLimit(client, userId, 'delete', 30, 600);
  // Remove the body and author label from public-facing storage; keep a tombstone for reports.
  await client.query("UPDATE community_annotations SET status='deleted',body='[Deleted by author]',gif=NULL,author_name='Reader',updated_at=CURRENT_TIMESTAMP WHERE id=$1", [id]);
  await client.query('DELETE FROM community_votes WHERE annotation_id=$1', [id]);
}
export async function voteAnnotation(client, id, userId, value) {
  const row = await getAnnotation(client, id);
  if (row.status !== 'visible') throw new CommunityError('Annotation not found.', 404);
  if (row.author_id === userId) throw new CommunityError('You cannot vote on your own annotation.');
  await consumeLimit(client, userId, 'vote', 60, 600);
  if (value === 0) await client.query('DELETE FROM community_votes WHERE annotation_id=$1 AND user_id=$2', [id, userId]);
  else await client.query(`INSERT INTO community_votes(annotation_id,user_id,value) VALUES($1,$2,$3)
    ON CONFLICT(annotation_id,user_id) DO UPDATE SET value=EXCLUDED.value`, [id, userId, value]);
  if (value === 1) await client.query('UPDATE community_annotations SET first_upvoted_at=COALESCE(first_upvoted_at,CURRENT_TIMESTAMP) WHERE id=$1', [id]);
}
export async function reportAnnotation(client, id, userId, report, reporterName = 'Reader') {
  const row = await getAnnotation(client, id);
  if (row.status !== 'visible') throw new CommunityError('Annotation not found.', 404);
  if (row.author_id === userId) throw new CommunityError('You can edit or delete your own annotation.');
  await consumeLimit(client, userId, 'report', 10, 3600);
  // One report per reader per annotation; no repeated reports to inflate the queue.
  await client.query(`INSERT INTO community_reports(annotation_id,user_id,reason,details,reporter_name) VALUES($1,$2,$3,$4,$5)
    ON CONFLICT(annotation_id,user_id) DO NOTHING`, [id, userId, report.reason, report.details, reporterName]);
}
export async function pendingReportCount(client) {
  const result = await client.query("SELECT COUNT(*) AS total FROM community_reports WHERE state='open'");
  return Number(result.rows[0].total);
}
export async function moderationQueue(client) {
  const { rows } = await client.query(`SELECT a.*, r.user_id AS reporter_id, r.reporter_name, r.reason, r.details, r.state AS report_state, r.created_at AS reported_at, r.reviewed_at, r.reviewed_by
    FROM community_reports r JOIN community_annotations a ON a.id=r.annotation_id
    ORDER BY CASE WHEN r.state='open' THEN 0 ELSE 1 END, r.created_at DESC LIMIT 100`);
  const hidden = await client.query("SELECT * FROM community_annotations WHERE status='hidden' ORDER BY updated_at DESC LIMIT 100");
  return [...rows.map(row => ({ ...annotationDTO(row, null), reporter: { id: row.reporter_id, name: row.reporter_name }, reason: row.reason, details: row.details, state: row.report_state, reportedAt: row.reported_at, reviewedAt: row.reviewed_at, reviewedBy: row.reviewed_by })),
    ...hidden.rows.map(row => ({ ...annotationDTO(row, null), reason: 'hidden', details: '', reportedAt: row.updated_at }))];
}
export async function moderateAnnotation(client, id, moderatorId, action) {
  if (!['hide', 'restore', 'dismiss'].includes(action)) throw new CommunityError('Choose a moderation action.');
  const result = await client.query('SELECT * FROM community_annotations WHERE id=$1 FOR UPDATE', [id]);
  const row = result.rows[0];
  if (!row) throw new CommunityError('Annotation not found.', 404);
  if (row.status === 'deleted' && action !== 'dismiss') throw new CommunityError('This annotation was deleted by its author.', 409);
  await consumeLimit(client, moderatorId, 'moderate', 100, 600);
  if (action !== 'dismiss') await client.query('UPDATE community_annotations SET status=$1,updated_at=CURRENT_TIMESTAMP WHERE id=$2', [action === 'hide' ? 'hidden' : 'visible', id]);
  await client.query("UPDATE community_reports SET state='resolved',reviewed_by=$1,reviewed_at=CURRENT_TIMESTAMP WHERE annotation_id=$2 AND state='open'", [moderatorId, row.id]);
}

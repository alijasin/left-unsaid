import {isSiteAdmin} from './admin-policy.js';
import {receivedVotes,voteCountsSQL} from './vote-counts.js';
import { consumeLimit } from './community-store.js';
import { CommunityError, requireScene } from './community-validation.js';
import { getPlayMeta, DEFAULT_PLAY } from './play-catalogue.js';
import { annotationDTO } from './community-store.js';
const sceneName = (id,play=DEFAULT_PLAY) => { const scene = requireScene(id,play); return scene.label || 'Act '+['','I','II','III','IV','V'][scene.act]+' · Scene '+scene.scene; };

export async function listOwnAnnotations(db, userId, offset = 0) {
  const count = await db.query("SELECT COUNT(*) AS total FROM community_annotations WHERE author_id=$1 AND status<>'deleted'", [userId]);
  const { rows } = await db.query(`SELECT a.*, COALESCE(v.score,0) AS score,v.upvotes,v.downvotes
    FROM community_annotations a LEFT JOIN (${voteCountsSQL}) v ON v.annotation_id=a.id
    WHERE a.author_id=$1 AND a.status<>'deleted'
    ORDER BY a.created_at DESC,a.id DESC LIMIT 30 OFFSET $2`, [userId, offset]);
  return { annotations: rows.map(row => ({ ...annotationDTO(row, userId), sceneName: sceneName(row.scene,row.play_slug), playTitle: getPlayMeta(row.play_slug || DEFAULT_PLAY).title })), total: Number(count.rows[0].total) };
}
export async function readLibrary(db, userId) {
  const bookmarks = await db.query('SELECT play_slug,scene,block_index,start_offset,end_offset,quote,created_at FROM reader_bookmarks WHERE user_id=$1 ORDER BY created_at DESC,scene,block_index,start_offset LIMIT 500', [userId]);
  const votes = await receivedVotes(db,userId);
  return { isAdmin:isSiteAdmin(userId), ...votes, bookmarks: bookmarks.rows.map(row => ({play:row.play_slug||DEFAULT_PLAY,playTitle:getPlayMeta(row.play_slug||DEFAULT_PLAY).title,scene:row.scene,sceneName:sceneName(row.scene,row.play_slug),block:row.block_index,start:row.start_offset,end:row.end_offset,quote:row.quote,createdAt:row.created_at})) };
}
export async function saveBookmark(db, userId, anchor, saved) {
  await consumeLimit(db,userId,'bookmark',60,60);
  const params=[userId,anchor.play||DEFAULT_PLAY,anchor.scene,anchor.block,anchor.start,anchor.end];
  const where='user_id=$1 AND play_slug=$2 AND scene=$3 AND block_index=$4 AND start_offset=$5 AND end_offset=$6';
  if(!saved){await db.query('DELETE FROM reader_bookmarks WHERE '+where,params);return;}
  const exists=await db.query('SELECT quote FROM reader_bookmarks WHERE '+where,params);if(exists.rows.length)return;
  const count=await db.query('SELECT COUNT(*) AS total FROM reader_bookmarks WHERE user_id=$1',[userId]);
  if(Number(count.rows[0].total)>=500)throw new CommunityError('Your bookmarks are full. Remove one before saving another.',409);
  await db.query('INSERT INTO reader_bookmarks(user_id,play_slug,scene,block_index,start_offset,end_offset,quote) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING',[...params,anchor.quote]);
}

import {endpoint,json,viewer} from '../../../lib/community-http.js';
import {CommunityError} from '../../../lib/community-validation.js';
import {isSiteAdmin} from '../../../lib/admin-policy.js';
import {withCommunityDatabase} from '../../../lib/community-db.js';
import {summarizeActivity} from '../../../lib/site-activity.js';
import {annotationCoverage} from '../../../lib/annotation-coverage.mjs';
import {catalogue} from '../../../catalogue.mjs';
import {getPlay} from '../../../lib/play-catalogue.js';
export const runtime='nodejs';
export const GET = endpoint(async request => {
 const { userId } = await viewer(true);
 if (!isSiteAdmin(userId)) throw new CommunityError('Administrator access is required.', 403);
 const q = new URL(request.url).searchParams;
 const days = [1, 7, 30].includes(Number(q.get('days'))) ? Number(q.get('days')) : 7;
 return json(await withCommunityDatabase(async db => {
  const rows = await db.query("SELECT to_char(day,'YYYY-MM-DD') AS day,visitor_hash,network_hash,account_hash,is_admin,kind,area,play_slug,traffic_source,device_type FROM site_activity WHERE day>=CURRENT_DATE-29");
  const notes = await db.query("SELECT play_slug,scene,block_index,start_offset,end_offset,status FROM community_annotations WHERE status='visible'");
  const activity = summarizeActivity(rows.rows, { days, includeOwn: q.get('own') === '1', workLimit: catalogue.length });
  const readerDays = new Map(activity.works.map(work => [work.slug, work.readerDays]));
  const coverage = catalogue.map(play => ({
   ...annotationCoverage(getPlay(play.slug), notes.rows, { includeSections: true }),
   readerDays: readerDays.get(play.slug) ?? 0
  }));
  return { ...activity, works: activity.works.slice(0, 10), coverage };
 }));
});

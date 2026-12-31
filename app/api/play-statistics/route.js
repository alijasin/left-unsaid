import catalogue from '../../../public/catalogue.json';
import {endpoint} from '../../../lib/community-http.js';
import {withCommunityDatabase} from '../../../lib/community-db.js';
import {getPlay} from '../../../lib/play-catalogue.js';
import {loadPlayStatistics,playStatistics,readingWindowDays} from '../../../lib/play-statistics.js';

export const runtime='nodejs';
export const dynamic='force-dynamic';
export const GET=endpoint(async()=>{
 const rows=await withCommunityDatabase(loadPlayStatistics);
 return Response.json({days:readingWindowDays,plays:playStatistics(catalogue.plays,rows,getPlay)},{
  headers:{'Cache-Control':'public, max-age=0, s-maxage=300, stale-while-revalidate=60'}
 });
});

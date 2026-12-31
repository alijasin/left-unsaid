import {endpoint,json,viewer} from '../../../../lib/community-http.js';
import {CommunityError,plainText} from '../../../../lib/community-validation.js';
import {withCommunityDatabase} from '../../../../lib/community-db.js';
import {consumeLimit} from '../../../../lib/community-store.js';
import {klipyResult} from '../../../../lib/comment-gifs.js';

export const runtime = 'nodejs';

export const GET = endpoint(async request => {
 const {userId} = await viewer(true);
 const key = process.env.KLIPY_API_KEY?.trim();
 if (!key) throw new CommunityError('GIF search is waiting for KLIPY setup.',503);
 const q = plainText(new URL(request.url).searchParams.get('q'),1,80,'Search');
 await withCommunityDatabase(async db => {
  await consumeLimit(db,userId,'gif-search',20,3600);
  await consumeLimit(db,'klipy','gif-search-global',90,3600);
 });
 const url = new URL('https://api.klipy.com/v2/search');
 url.search = new URLSearchParams({key,q,limit:'12',contentfilter:'high',media_filter:'tinygif'});
 const response = await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(6000),redirect:'error'}).catch(() => null);
 if (response?.status === 429) throw new CommunityError('GIF search reached its hourly limit. Try again later.',429);
 if (!response?.ok) throw new CommunityError('GIF search is temporarily unavailable.',503);
 const data = await response.json().catch(() => null);
 if (!Array.isArray(data?.results)) throw new CommunityError('GIF search is temporarily unavailable.',503);
 return json({gifs:data.results.map(item => klipyResult(item,key)).filter(Boolean)});
});

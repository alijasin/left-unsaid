import {searchEverything} from '../../../lib/global-search.js';
export const runtime='nodejs';
export async function GET(request){
 const params=new URL(request.url).searchParams,q=(params.get('q')||'').trim().slice(0,120),play=params.get('play'),author=params.get('author');
 return Response.json(await searchEverything(q,{play,author}),{headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}

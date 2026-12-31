import { endpoint,json,viewer,requireSameOrigin,readBody } from '../../../lib/community-http.js';
import { validateAnchor,CommunityError } from '../../../lib/community-validation.js';
import { withCommunityDatabase } from '../../../lib/community-db.js';
import { readLibrary,saveBookmark,listOwnAnnotations } from '../../../lib/reader-library.js';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const GET=endpoint(async request=>{
 const {userId,canModerate}=await viewer(true);
 const query=new URL(request.url).searchParams;
 if(query.get('view')==='annotations'){
  const offset=Number(query.get('offset')||0);
  if(!Number.isInteger(offset)||offset<0||offset>100000)throw new CommunityError('Choose a valid page.');
  return json(await withCommunityDatabase(db=>listOwnAnnotations(db,userId,offset)));
 }
 return json({...await withCommunityDatabase(db=>readLibrary(db,userId)),canModerate});
});
export const PUT=endpoint(async request=>{
 requireSameOrigin(request);const {userId,canModerate}=await viewer(true);const input=await readBody(request);
 if(typeof input.saved!=='boolean')throw new CommunityError('Choose whether to save this passage.');
 const anchor=validateAnchor(input);
 return json({...await withCommunityDatabase(async db=>{await saveBookmark(db,userId,anchor,input.saved);return readLibrary(db,userId);}),canModerate});
});

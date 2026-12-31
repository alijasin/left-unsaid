import {endpoint,json,viewer} from '../../../../lib/community-http.js';
import {withCommunityDatabase} from '../../../../lib/community-db.js';
import {ownPublicProfile} from '../../../../lib/public-profile.js';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const GET=endpoint(async()=>{
 const {userId}=await viewer(true);
 return json(await withCommunityDatabase(db=>ownPublicProfile(db,userId)));
});

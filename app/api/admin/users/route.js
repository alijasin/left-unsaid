import {clerkClient} from '@clerk/nextjs/server';
import {endpoint,json,moderator} from '../../../../lib/community-http.js';
import {withCommunityDatabase} from '../../../../lib/community-db.js';
import {listModeratorUsers,userListOptions} from '../../../../lib/moderator-users.js';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const GET=endpoint(async request=>{
 const viewer=await moderator(),options=userListOptions(new URL(request.url).searchParams);
 const client=await clerkClient();
 return json(await listModeratorUsers({viewer,users:client.users,withDatabase:withCommunityDatabase,options}));
});

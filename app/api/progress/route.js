import { auth } from '@clerk/nextjs/server';
import { getClerkSettings } from '../../../lib/clerk-settings.js';
import { endpoint,json,requireSameOrigin,readBody } from '../../../lib/community-http.js';
import { CommunityError } from '../../../lib/community-validation.js';
import { withCommunityDatabase } from '../../../lib/community-db.js';
import { readProgress,saveProgress,validateReading } from '../../../lib/reading-progress.js';
export const runtime='nodejs';
export const dynamic='force-dynamic';
async function owner(){const userId=getClerkSettings().enabled?(await auth()).userId:null;if(!userId)throw new CommunityError('Sign in to sync your reading.',401);return userId;}
export const GET=endpoint(async()=>{const userId=await owner();return json({progress:await withCommunityDatabase(db=>readProgress(db,userId))});});
const update=manual=>endpoint(async request=>{
 requireSameOrigin(request);const userId=await owner(),input=validateReading(await readBody(request),manual);
 const result=await withCommunityDatabase(db=>saveProgress(db,userId,input,manual));
 return json(result,result.conflict?409:200);
});
export const PUT=update(false);
export const PATCH=update(true);

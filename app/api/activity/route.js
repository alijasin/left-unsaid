import {trafficDimensions} from '../../../lib/traffic-dimensions.js';
import {endpoint,json,requireSameOrigin,readBody} from '../../../lib/community-http.js';
import {auth} from '@clerk/nextjs/server';
import {getClerkSettings} from '../../../lib/clerk-settings.js';
import {activityIdentity,validateActivity,recordActivity} from '../../../lib/site-activity.js';
import {withCommunityDatabase} from '../../../lib/community-db.js';
import {consumeLimit} from '../../../lib/community-store.js';
export const runtime='nodejs';
export const POST=endpoint(async request=>{requireSameOrigin(request);const body=await readBody(request),input=validateActivity(body),userId=getClerkSettings().enabled?(await auth()).userId:null,identity=activityIdentity(request.headers,userId);if(!identity)return json({recorded:false});await withCommunityDatabase(async db=>{await consumeLimit(db,identity.visitor,'activity',80,60);await recordActivity(db,identity,{...input,traffic:trafficDimensions(request.headers,body.referrer,process.env.NEXT_PUBLIC_APP_URL||new URL(request.url).origin)});});return json({recorded:true});});

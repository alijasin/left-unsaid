import {endpoint,json} from '../../../../lib/community-http.js';
import {requireId} from '../../../../lib/community-validation.js';
import {withCommunityDatabase} from '../../../../lib/community-db.js';
import {publicReader} from '../../../../lib/public-reader.js';
export const runtime='nodejs';
export const GET=endpoint(async(request,context)=>{const id=requireId((await context.params).id);return json(await withCommunityDatabase(db=>publicReader(db,id)));});

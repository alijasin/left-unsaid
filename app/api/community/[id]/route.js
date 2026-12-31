import { endpoint, json, viewer, readBody, requireSameOrigin } from '../../../../lib/community-http.js';
import { requireId, validateGifSelection } from '../../../../lib/community-validation.js';
import { withCommunityDatabase } from '../../../../lib/community-db.js';
import { editAnnotation, deleteAnnotation,publicAnnotation } from '../../../../lib/community-store.js';
export const runtime = 'nodejs';
export const GET=endpoint(async(request,context)=>{const {userId}=await viewer();const id=requireId((await context.params).id);return json({annotation:await withCommunityDatabase(db=>publicAnnotation(db,id,userId))});});
export const PATCH = endpoint(async (request, context) => {
  requireSameOrigin(request); const { userId } = await viewer(true);
  const id = requireId((await context.params).id);
  const {body,gifToken} = await readBody(request);
  const gif = validateGifSelection(gifToken);
  return json({ annotation: await withCommunityDatabase(db => editAnnotation(db, id, userId, body, gif)) });
});
export const DELETE = endpoint(async (request, context) => {
  requireSameOrigin(request); const { userId } = await viewer(true);
  const id = requireId((await context.params).id);
  await withCommunityDatabase(db => deleteAnnotation(db, id, userId));
  return json({ ok: true });
});

import { endpoint, json, moderator, readBody, requireSameOrigin } from '../../../../lib/community-http.js';
import { requireId } from '../../../../lib/community-validation.js';
import { withCommunityDatabase } from '../../../../lib/community-db.js';
import { moderateAnnotation } from '../../../../lib/community-store.js';
export const runtime = 'nodejs';
export const PATCH = endpoint(async (request, context) => {
  requireSameOrigin(request); const { userId } = await moderator();
  const id = requireId((await context.params).id), { action } = await readBody(request);
  await withCommunityDatabase(db => moderateAnnotation(db, id, userId, action));
  return json({ ok: true });
});

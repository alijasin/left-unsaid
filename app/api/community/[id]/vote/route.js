import { endpoint, json, viewer, readBody, requireSameOrigin } from '../../../../../lib/community-http.js';
import { requireId, validateVote } from '../../../../../lib/community-validation.js';
import { withCommunityDatabase } from '../../../../../lib/community-db.js';
import { voteAnnotation } from '../../../../../lib/community-store.js';
export const runtime = 'nodejs';
export const PUT = endpoint(async (request, context) => {
  requireSameOrigin(request); const { userId } = await viewer(true);
  const id = requireId((await context.params).id), value = validateVote((await readBody(request)).value);
  await withCommunityDatabase(db => voteAnnotation(db, id, userId, value));
  return json({ ok: true });
});

import { endpoint, json, viewer, readBody, requireSameOrigin, authorName } from '../../../../../lib/community-http.js';
import { requireId, validateReport } from '../../../../../lib/community-validation.js';
import { withCommunityDatabase } from '../../../../../lib/community-db.js';
import { reportAnnotation } from '../../../../../lib/community-store.js';
export const runtime = 'nodejs';
export const POST = endpoint(async (request, context) => {
  requireSameOrigin(request); const { userId } = await viewer(true);
  const id = requireId((await context.params).id), report = validateReport(await readBody(request));
  const reporter = await authorName();
  await withCommunityDatabase(db => reportAnnotation(db, id, userId, report, reporter));
  return json({ ok: true });
});

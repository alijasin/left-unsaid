import { endpoint, json, viewer, authorName, readBody, requireSameOrigin } from '../../../lib/community-http.js';
import { CommunityError, requirePlay, requireScene, validateAnchor, validateAnnotation } from '../../../lib/community-validation.js';
import { withCommunityDatabase, communityConfigured } from '../../../lib/community-db.js';
import { createAnnotation, listAnnotations, pendingReportCount } from '../../../lib/community-store.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const GET = endpoint(async request => {
  const query = new URL(request.url).searchParams;
  const play = requirePlay(query.get('play') || undefined).slug;
  const scene = requireScene(query.get('scene'), play).id;
  const offset = Number(query.get('offset') || 0);
  if (!Number.isInteger(offset) || offset < 0 || offset > 100000) throw new CommunityError('Choose a valid page.');
  const anchor = query.has('block') ? validateAnchor({ play, scene, block: Number(query.get('block')), start: Number(query.get('start')), end: Number(query.get('end')) }) : null;
  const user = await viewer();
  if (!communityConfigured()) return json({ annotations: [], total: 0, ...user, userId: undefined, signedIn: !!user.userId, available: false });
  const result = await withCommunityDatabase(async db => ({
    ...await listAnnotations(db, { scene, viewerId: user.userId, anchor, offset, play }),
    ...(user.canModerate ? { pendingReports: await pendingReportCount(db) } : {}),
  }));
  return json({ ...result, signedIn: !!user.userId, canModerate: user.canModerate, available: true });
});
export const POST = endpoint(async request => {
  requireSameOrigin(request);
  const { userId } = await viewer(true);
  const input = validateAnnotation(await readBody(request));
  const author = await authorName();
  const annotation = await withCommunityDatabase(db => createAnnotation(db, userId, author, input));
  return json({ annotation }, 201);
});

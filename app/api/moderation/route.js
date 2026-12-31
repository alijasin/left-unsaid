import { endpoint, json, moderator } from '../../../lib/community-http.js';
import { withCommunityDatabase } from '../../../lib/community-db.js';
import { moderationQueue, pendingReportCount } from '../../../lib/community-store.js';
import { clerkClient } from '@clerk/nextjs/server';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const GET = endpoint(async request => {
  await moderator();
  if (new URL(request.url).searchParams.get('summary') === '1') return json({ pendingReports: await withCommunityDatabase(pendingReportCount) });
  const { reports, pendingReports } = await withCommunityDatabase(async db => ({ reports: await moderationQueue(db), pendingReports: await pendingReportCount(db) }));
  const legacyIds = [...new Set(reports.filter(report => report.reporter?.name === 'Reader').map(report => report.reporter.id))];
  if (legacyIds.length) {
    try {
      const client = await clerkClient();
      const { data } = await client.users.getUserList({ userId: legacyIds, limit: 100 });
      const names = new Map(data.map(user => [user.id, user.username || user.firstName || 'Reader']));
      for (const report of reports) if (report.reporter?.name === 'Reader' && names.has(report.reporter.id)) report.reporter.name = names.get(report.reporter.id);
    } catch { /* Stable IDs remain available even if an old account was deleted or Clerk is unavailable. */ }
  }
  return json({ reports, pendingReports });
});

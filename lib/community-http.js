import { auth, currentUser } from '@clerk/nextjs/server';
import { getClerkSettings } from './clerk-settings.js';
import { CommunityError, isModerator, hasModeratorRole } from './community-validation.js';

export function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store', 'Vary': 'Cookie', 'X-Content-Type-Options': 'nosniff' } });
}
export async function viewer(required = false) {
  const userId = getClerkSettings().enabled ? (await auth()).userId : null;
  if (required && !userId) throw new CommunityError('Sign in to contribute.', 401);
  // Clerk private metadata is writable only through trusted dashboard/backend access.
  const canModerate = Boolean(userId && (isModerator(userId) || hasModeratorRole(await currentUser())));
  return { userId, canModerate };
}
export async function moderator() {
  const user = await viewer(true);
  if (!user.canModerate) throw new CommunityError('Moderator access is required.', 403);
  return user;
}
export async function authorName() {
  const user = await currentUser();
  // No emails or OAuth tokens copied into community records.
  return (user?.username || user?.firstName || 'Reader').slice(0, 80);
}
export function requireSameOrigin(request) {
  const origin = request.headers.get('origin');
  const expected = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
  if (!origin || origin !== new URL(expected).origin) throw new CommunityError('Please submit from Left Unsaid.', 403);
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) throw new CommunityError('Send a JSON request.', 415);
}
export async function readBody(request) {
  if (Number(request.headers.get('content-length')) > 16000) throw new CommunityError('Request is too large.', 413);
  const reader = request.body?.getReader();
  if (!reader) throw new CommunityError('A request body is required.');
  const decoder = new TextDecoder(); let text = '', size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 16000) { await reader.cancel(); throw new CommunityError('Request is too large.', 413); }
    text += decoder.decode(value, { stream: true });
  }
  text += decoder.decode();
  try {
    const input = JSON.parse(text);
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error();
    return input;
  } catch { throw new CommunityError('Send a valid JSON object.'); }
}
export function endpoint(handler) {
  return async (...args) => {
    try { return await handler(...args); }
    catch (error) {
      if (error instanceof CommunityError) return json({ error: error.message }, error.status);
      // Do not log connection strings, posted text, or raw database error objects.
      console.error('Community request failed:', error?.code || error?.name || 'Error');
      return json({ error: 'Community annotations are temporarily unavailable. Please try again.' }, 503);
    }
  };
}

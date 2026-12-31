// Return public configuration only. Never send the secret key to a client component.
export function getClerkSettings(env = process.env) {
  const publishableKey = env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim() || '';
  const secretKey = env.CLERK_SECRET_KEY?.trim() || '';
  const publicMode = publishableKey.match(/^pk_(test|live)_[A-Za-z0-9+/=_-]+$/)?.[1];
  const secretMode = secretKey.match(/^sk_(test|live)_[A-Za-z0-9_-]+$/)?.[1];
  return {
    enabled: Boolean(publicMode && publicMode === secretMode),
    publishableKey,
    mode: publicMode || null,
  };
}

export function getAuthorizedParties(env = process.env) {
  const origin = env.NEXT_PUBLIC_APP_URL?.trim();
  if (!origin) return undefined;
  try {
    const url = new URL(origin);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return [];
    if (url.protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) return [];
    if (url.pathname !== '/' || url.search || url.hash) return [];
    return [url.origin];
  } catch { return []; }
}

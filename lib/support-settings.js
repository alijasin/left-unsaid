export function supportUrl(env = process.env) {
 const value = env.MARGIN_SUPPORT_URL?.trim();
 if (!value) return null;
 try {
  const url = new URL(value);
  if (url.protocol !== 'https:' || !['ko-fi.com','www.ko-fi.com'].includes(url.hostname) || url.username || url.password || !/^\/[A-Za-z0-9_-]+\/?$/.test(url.pathname)) return null;
  return url.href;
 } catch {
  return null;
 }
}

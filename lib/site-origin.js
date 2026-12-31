export const SITE_ORIGIN='https://leftunsaid.org';
export function canonicalUrl(path='/'){return new URL(path,SITE_ORIGIN).href;}

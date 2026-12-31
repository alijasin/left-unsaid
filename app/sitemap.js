import catalogue from '../public/catalogue.json';
import {canonicalUrl} from '../lib/site-origin.js';
import {getPlay} from '../lib/play-catalogue.js';
import {seoPaths} from '../lib/seo-urls.mjs';
import {annotationPath,annotationSitemapIds} from '../lib/annotation-pages.js';
import {communityConfigured,withCommunityDatabase} from '../lib/community-db.js';
export const dynamic='force-dynamic';
export const runtime='nodejs';
export default async function sitemap(){
 const paths=seoPaths(catalogue,getPlay);
 if(communityConfigured())try{
  const ids=await withCommunityDatabase(annotationSitemapIds);
  paths.push(...ids.map(annotationPath));
 }catch{console.warn('Annotation sitemap temporarily unavailable.');}
 return paths.map(path=>({url:canonicalUrl(path)}));
}

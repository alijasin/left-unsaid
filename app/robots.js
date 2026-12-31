import {canonicalUrl} from '../lib/site-origin.js';
export default function robots(){
 const disallow=['/admin','/api/','/profile'];
 // Explicit groups repeat private-path exclusions because crawlers select the most specific group.
 return {rules:['*','OAI-SearchBot','PerplexityBot'].map(userAgent=>({userAgent,allow:'/',disallow})),sitemap:canonicalUrl('/sitemap.xml')};
}

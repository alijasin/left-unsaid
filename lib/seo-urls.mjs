import {featuredWorks,sectionPath} from './featured-sections.mjs';

// The sitemap and audit share this list so they cannot drift apart.
export function fullTextPath(slug){return '/plays/'+slug+'/text';}

export function seoPaths(catalogue,getPlay) {
 const paths=['/',...catalogue.authors.map(a=>'/authors/'+a.id),...catalogue.plays.map(p=>'/plays/'+p.slug)];
 for(const slug of featuredWorks){
  const play=getPlay(slug);
  if(!play?.scenes?.length)throw Error('Missing featured work: '+slug);
  paths.push(fullTextPath(slug));
  for(const scene of play.scenes)paths.push(sectionPath(slug,scene));
 }
 return paths;
}

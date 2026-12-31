import {cache} from 'react';
import {notFound} from 'next/navigation';
import {withCommunityDatabase,communityConfigured} from '../../../lib/community-db.js';
import {publicAnnotation} from '../../../lib/community-store.js';
import {CommunityError} from '../../../lib/community-validation.js';
import {annotationPath,validAnnotationId,indexableAnnotation} from '../../../lib/annotation-pages.js';
import {canonicalUrl} from '../../../lib/site-origin.js';
import {getPlay} from '../../../lib/play-catalogue.js';
import {sectionLabel,sectionPath,hasSectionPages} from '../../../lib/featured-sections.mjs';
import {passageHref} from '../../../public/passage-url.js';
import SiteHeader from '../../../components/site-header.jsx';
import SiteFooter from '../../../components/site-footer.jsx';
import SiteLinks from '../../../components/site-links.jsx';
import GlobalSearch from '../../../components/global-search.jsx';
import AccountMenu from '../../../components/account-menu.jsx';

export const dynamic='force-dynamic';
export const runtime='nodejs';
const readNote=cache(async id=>{
 if(!validAnnotationId(id)||!communityConfigured())return null;
 try{
  const note=await withCommunityDatabase(db=>publicAnnotation(db,id));
  const play=getPlay(note.play),scene=play?.scenes.find(s=>s.id===note.scene);
  const block=scene?.blocks[note.block];
  if(!block||block.text.slice(note.start,note.end)!==note.quote)return null;
  return {note,play,scene};
 }catch(error){if(error instanceof CommunityError&&error.status===404)return null;throw error;}
});
export async function generateMetadata({params}){
 const {id}=await params,result=await readNote(id);
 if(!result)return {title:'Annotation unavailable | Left Unsaid',robots:{index:false,follow:true}};
 const {note,play,scene}=result,title=play.title+' — '+note.quote.replace(/\s+/g,' ').slice(0,65)+' | Left Unsaid';
 return {title,description:(note.body||note.quote).replace(/\s+/g,' ').slice(0,155),
  alternates:{canonical:canonicalUrl(annotationPath(note.id))},
  robots:{index:indexableAnnotation(note),follow:true},
  openGraph:{title,url:canonicalUrl(annotationPath(note.id)),type:'article'}};
}
export default async function AnnotationPage({params}){
 const {id}=await params,result=await readNote(id);if(!result)notFound();
 const {note,play,scene}=result;
 const reader=passageHref({play:play.slug,scene:scene.id,block:note.block,start:note.start,end:note.end,annotation:note.id});
 return <div className="section-page"><SiteHeader strap="Read between the lines."><GlobalSearch/><SiteLinks/><AccountMenu/></SiteHeader>
 <main className="section-reading"><nav className="section-breadcrumb" aria-label="Breadcrumb"><a href={'/authors/'+play.authorId}>{play.author}</a><span aria-hidden="true"> / </span><a href={'/plays/'+play.slug}>{play.title}</a></nav>
 <div className="section-heading"><span className="eyebrow">Annotation</span><h1>{play.title} <span> · {sectionLabel(scene)}</span></h1></div>
 <article className="section-block"><blockquote style={{whiteSpace:'pre-wrap'}}>{note.quote}</blockquote><p style={{whiteSpace:'pre-wrap'}}>{note.body}</p><p>— {note.author}</p>
 <p>{note.upvotes} upvotes · {note.downvotes} downvotes</p><p><a href={reader}>Read and vote in context ↗</a></p>
 {hasSectionPages(play.slug)&&<p><a href={sectionPath(play.slug,scene)}>Read the full section ↗</a></p>}</article>
 </main><SiteFooter/></div>;
}

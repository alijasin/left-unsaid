import {presentationFor} from '../../../../../public/reading-presentation.js';
import {sourceSpeakerMarks} from '../../../../../public/source-display.js';
import {notFound,permanentRedirect} from 'next/navigation';
import {getPlay} from '../../../../../lib/play-catalogue.js';
import {hasSectionPages,resolveSection,sectionKey,sectionLabel,sectionPath} from '../../../../../lib/featured-sections.mjs';
import {canonicalUrl} from '../../../../../lib/site-origin.js';
import {editorialId} from '../../../../../lib/editorial-identity.js';
import {annotationPath} from '../../../../../lib/annotation-pages.js';
import {withCommunityDatabase,communityConfigured} from '../../../../../lib/community-db.js';
import SiteHeader from '../../../../../components/site-header.jsx';
import SiteFooter from '../../../../../components/site-footer.jsx';
import SiteLinks from '../../../../../components/site-links.jsx';
import GlobalSearch from '../../../../../components/global-search.jsx';
import AccountMenu from '../../../../../components/account-menu.jsx';
export const dynamic='force-dynamic';
function sourceText(slug,scene,index,block){
 const marks=sourceSpeakerMarks(slug,scene.id,index,block.text);
 if(!marks.length)return block.text;
 const parts=[];let offset=0;
 for(const mark of marks){parts.push(block.text.slice(offset,mark.start));parts.push(<span className="embedded-speaker" key={mark.start}>{block.text.slice(mark.start,mark.end)}</span>);offset=mark.end;}
 parts.push(block.text.slice(offset));return parts;
}
async function resolve(params){
 const {slug,section}=await params;
 if(!hasSectionPages(slug)&&!/^section-[1-9]\d{0,3}$/.test(section))return null;
 const play=getPlay(slug),match=play&&resolveSection(play.scenes,section);
 return match?{play,...match,requested:section}:null;
}
export async function generateMetadata({params}){
 const result=await resolve(params);
 if(!result||!hasSectionPages(result.play.slug))return {title:'Section not found',robots:{index:false,follow:false}};
 const {play,scene,canonical}=result,label=sectionLabel(scene),name=play.title+' '+label.replace(' · ', ', ');
 return {title:name+' — '+(canonical==='prologue'?(scene.notes?.length?'Opening Lines & Notes':'Opening Lines'):(scene.notes?.length?'Text & Notes':'Full Text'))+' | Left Unsaid',description:'Read '+label+' from '+play.title+' by '+play.author+'.'+(scene.notes?.length?' Explore notes alongside the text.':''),alternates:{canonical:canonicalUrl(sectionPath(play.slug,scene))},openGraph:{title:name+' | Left Unsaid',url:canonicalUrl(sectionPath(play.slug,scene)),type:'article'}};
}
export default async function SectionPage({params}){
 const result=await resolve(params);if(!result)notFound();
 const {play,scene,canonical,requested}=result;
 const slug=play.slug;
 if(!hasSectionPages(play.slug))permanentRedirect('/plays/'+play.slug+'#'+scene.id);
 if(requested!==canonical)permanentRedirect(sectionPath(play.slug,scene));
 const index=play.scenes.findIndex(s=>s.id===scene.id),prev=play.scenes[index-1],next=play.scenes[index+1];
 const notes=new Map();let hidden=new Set();
 if(communityConfigured())try{hidden=new Set(await withCommunityDatabase(async db=>(await db.query("SELECT source_note_id FROM community_annotations WHERE play_slug=$1 AND scene=$2 AND source_note_id IS NOT NULL AND status<>'visible'",[slug,scene.id])).rows.map(r=>r.source_note_id)));}catch{hidden=new Set((scene.notes||[]).map(n=>n.id));}
 for(const note of scene.notes||[]){if(!note.body||hidden.has(note.id))continue;const list=notes.get(note.block)||[];list.push(note);notes.set(note.block,list);}
 return <div className="section-page"><SiteHeader strap="Read between the lines."><GlobalSearch/><SiteLinks/><AccountMenu/></SiteHeader>
 <main className="section-reading"><nav className="section-breadcrumb" aria-label="Breadcrumb"><a href={'/authors/'+play.authorId}>{play.author}</a><span aria-hidden="true"> / </span><a href={'/plays/'+play.slug}>{play.title}</a></nav>
 <div className="section-heading"><span className="eyebrow">{play.title}</span><h1>{play.title} <span> · {sectionLabel(scene)}</span></h1>{scene.title&&scene.title!==sectionLabel(scene)&&<p>{scene.title}</p>}<a className="section-open" href={'/plays/'+play.slug+'#'+scene.id}>Open in reader ↗</a></div>
 <article aria-label="Section text">{scene.blocks.map((block,i)=>{const display=presentationFor(play,scene,i),marks=sourceSpeakerMarks(slug,scene.id,i,block.text);return <div key={i} className={'section-block '+(display.stage||display.direction?'section-stage':'')} id={'line-'+i}>{block.speaker&&display.speaker&&!marks.some(m=>m.start===0)&&<strong>{display.speaker}</strong>}<p>{sourceText(slug,scene,i,block)}</p>{notes.has(i)&&<details className="section-notes"><summary>{notes.get(i).length===1?'Note':'Notes'} ({notes.get(i).length})</summary>{notes.get(i).map((note,j)=><div key={note.id||j}><p>{note.body}</p>{block.type==='speech'&&<a href={annotationPath(editorialId([slug,scene.id,note.id].join('/')))}>View note ↗</a>}</div>)}</details>}</div>})}</article>
 <nav className="section-pagination" aria-label="Adjacent sections">{prev?<a href={sectionPath(play.slug,prev)}>← {sectionLabel(prev)}</a>:<span/>}{next&&<a href={sectionPath(play.slug,next)}>{sectionLabel(next)} →</a>}</nav>
 <details className="scene-directory"><summary>All {play.genre==='Novel'?'chapters':'scenes'}</summary><ol>{play.scenes.map(s=><li key={s.id}><a aria-current={s.id===scene.id?'page':undefined} href={sectionPath(play.slug,s)}>{sectionLabel(s)}</a></li>)}</ol></details>
 </main><SiteFooter><p>Source edition from <a href={play.source}>{play.sourceLabel||play.author}</a>.</p></SiteFooter></div>;
}

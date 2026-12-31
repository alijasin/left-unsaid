import {notFound} from 'next/navigation';
import {getPlay} from '../../../../lib/play-catalogue.js';
import {hasSectionPages,sectionLabel,sectionPath} from '../../../../lib/featured-sections.mjs';
import {fullTextPath} from '../../../../lib/seo-urls.mjs';
import {canonicalUrl} from '../../../../lib/site-origin.js';
import SiteHeader from '../../../../components/site-header.jsx';
import SiteFooter from '../../../../components/site-footer.jsx';
import GlobalSearch from '../../../../components/global-search.jsx';
import SiteLinks from '../../../../components/site-links.jsx';
import AccountMenu from '../../../../components/account-menu.jsx';

export async function generateMetadata({params}){
 const {slug}=await params,play=hasSectionPages(slug)&&getPlay(slug);
 if(!play)return {title:'Text not found',robots:{index:false,follow:false}};
 return {title:play.title+' — Full Text by '+play.author+' | Left Unsaid',
  description:'Read the complete text of '+play.title+' by '+play.author+', with links to individual sections and notes.',
  alternates:{canonical:canonicalUrl(fullTextPath(slug))},
  openGraph:{title:play.title+' — Full Text | Left Unsaid',url:canonicalUrl(fullTextPath(slug)),type:'article'}};
}
export default async function FullTextPage({params}){
 const {slug}=await params,play=hasSectionPages(slug)&&getPlay(slug);
 if(!play)notFound();
 return <div className="section-page"><SiteHeader strap="Read between the lines."><GlobalSearch/><SiteLinks/><AccountMenu/></SiteHeader>
 <main className="section-reading full-text">
 <nav className="section-breadcrumb" aria-label="Breadcrumb"><a href={'/authors/'+play.authorId}>{play.author}</a><span aria-hidden="true"> / </span><a href={'/plays/'+slug}>{play.title}</a></nav>
 <div className="section-heading"><span className="eyebrow">Full text</span><h1>{play.title}</h1><a className="section-open" href={'/plays/'+slug}>Open in reader ↗</a></div>
 <details className="scene-directory"><summary>Contents</summary><ol>{play.scenes.map(s=><li key={s.id}><a href={'#'+s.id}>{sectionLabel(s)}</a></li>)}</ol></details>
 {play.scenes.map(scene=><section className="full-text-section" id={scene.id} key={scene.id}>
 <h2>{sectionLabel(scene)}</h2><a className="section-open" href={sectionPath(slug,scene)}>Section & notes ↗</a>
 {scene.blocks.map((block,i)=><div className={'section-block '+(block.type==='stage'?'section-stage':'')} key={i}>{block.speaker&&<strong>{block.speaker}</strong>}<p>{block.text}</p></div>)}
 </section>)}
 </main><SiteFooter><p>Source edition from <a href={play.source}>{play.sourceLabel||play.author}</a>.</p></SiteFooter></div>;
}

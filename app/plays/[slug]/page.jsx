import {hasSectionPages,sectionKey,sectionLabel} from '../../../lib/featured-sections.mjs';
import {canonicalUrl} from '../../../lib/site-origin.js';
import {getPlay} from '../../../lib/play-catalogue.js';
import Script from 'next/script';
import { notFound } from 'next/navigation';
import library from '../../../public/catalogue.json';
const catalogue=library.plays;
import ReaderMarkup from '../../../components/reader-markup.jsx';
export const dynamic='force-dynamic';
function meta(slug){const play=catalogue.find(p=>p.slug===slug);return play?{...play,sourceText:slug==='the-merchant-of-venice'?'/source.txt':'/texts/'+slug+'.txt'}:null;}
export async function generateMetadata({params}){const {slug}=await params;const play=meta(slug);return play?{title:play.title+' — '+play.author+' | Left Unsaid',description:play.description,alternates:{canonical:canonicalUrl('/plays/'+slug)},openGraph:{title:play.title+' — '+play.author,description:play.description,url:canonicalUrl('/plays/'+slug),type:'article'}}:{title:'Play not found',robots:{index:false,follow:false}};}
export default async function ReaderPage({params}){const {slug}=await params;const play=meta(slug);if(!play)notFound();const scenes=getPlay(slug)?.scenes||[];const sections=hasSectionPages(slug)?scenes.map(scene=>({key:sectionKey(scene),label:sectionLabel(scene)})):undefined;return <><ReaderMarkup play={{...play,sections}} initialScene={scenes[0]}/><Script src="/app.js?v=25" type="module" strategy="afterInteractive"/></>;}

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const source = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
const body = source.match(/<body>([\s\S]*?)<\/body>/)?.[1];
if (!body) throw new Error('Reader template has no body.');
let markup = body
  .replace(/(<div class="scene-bar">[\s\S]*?)(<section class="scene-heading wrap">[\s\S]*?<\/section>)/, '$2$1')
  .replace('Shakespeare, unpacked.','Read between the lines.')
  .replace('Opening the play…','Opening the text…')
  .replace('aria-label="Play text"','aria-label="Reading text"')
  .replace('An independent Shakespeare reading companion.','An independent reading companion.')
  .replace(/<section class="hero">[\s\S]*?<\/section>/, '<ReaderHero play={play} />')
  .replaceAll('href="#1-1"','href="/"')
  .replace('href="https://www.gutenberg.org/ebooks/1515"','href={play.source}')
  .replace('Project Gutenberg, ebook 1515','{play.sourceLabel}')
  .replace('href="source.txt"','href={play.sourceText}')
  .replace(/\bclass=/g, 'className=')
  .replace(/\btabindex=/g, 'tabIndex=')
  .replace(/\bfor=/g, 'htmlFor=')
  .replace(/<br\s*>/g, '<br />')
  .replace('<button id="search-open">Search <span aria-hidden="true">↗</span></button>', '<GlobalSearch /><button id="search-open" hidden>Search this play</button>')
  .replace('<nav aria-label="Reading tools">', '<nav className="site-navigation" aria-label="Reading tools">')
  .replace('</nav>', '<SiteLinks /><AccountMenu /></nav>')
  .replace('<details id="context">', '<details id="context">')
  .replace('<button id="scene-notes"></button>', '')
  .replace('<button id="highlights"', '<button id="scene-notes" className="scene-notes-button" aria-label="Reader notes" title="Reader notes">Notes</button><button id="highlights"')
  .replace('<aside id="annotation"', '<div className="reader-margin"><div className="annotation-idle"><span className="eyebrow">IN THE MARGINS</span><p>Every line has<br />more to say.</p><small>Click a highlight to explore its readings.<br />Use the ＋ beside a line to add yours.</small></div><div id="community-panel-mount"></div><aside id="annotation"')
  .replace('</aside></main>', '</aside></div></main>')
  .replace('<!-- COMMUNITY_ANNOTATIONS -->', '<CommunityAnnotations authEnabled={getClerkSettings().enabled} playSlug={play.slug} />');

const headerPattern=/<header><a className="brand" href="\/">Left<span> Unsaid<\/span><\/a><span className="strap">Read between the lines\.<\/span><nav className="site-navigation" aria-label="Reading tools">([\s\S]*?)<\/nav><\/header>/;
const headerMatch=markup.match(headerPattern);
if(!headerMatch)throw new Error('Reader header could not be converted to shared site chrome.');
const headerContent=headerMatch[1].replace(/<a className="support-link static-support"[^>]*>[\s\S]*?<\/a>/,'');
markup=markup.replace(headerMatch[0],'<SiteHeader strap="Read between the lines." navLabel="Reading tools">'+headerContent+'</SiteHeader>');
const footerPattern=/<footer><div><a className="brand" href="\/">Left<span> Unsaid<\/span><\/a><p>A little context goes a long way\.<\/p><\/div>([\s\S]*?)<\/footer>/;
const footerMatch=markup.match(footerPattern);
if(!footerMatch)throw new Error('Reader footer could not be converted to shared site chrome.');
const footerContent=footerMatch[1].replace(/<a className="support-link static-support"[^>]*>[\s\S]*?<\/a>/,'').replace(/^<div className="source-note">([\s\S]*?)<\/div>$/,'$1');
markup=markup.replace(footerMatch[0],'<SiteFooter description="A little context goes a long way.">'+footerContent+'</SiteFooter>');
markup=markup.replace(/(<article id="passage" aria-label="Reading text">)[\s\S]*?(<\/article>)/,"$1<div className=\"initial-reading\">{initialScene?.blocks?.map((block,index)=><div key={index} className={block.type==='stage'?'stage':'speech'}>{block.speaker&&<strong>{block.speaker}</strong>}<p style={{whiteSpace:'pre-line'}}>{block.text}</p></div>)}</div>$2");
markup=markup.replace(/(<div id="scene-options"[^>]*>)(<\/div>)/,(_,a,b)=>a.replace('role="group"','data-section-pages={play.sections ? "true" : undefined} role="group"')+"{play.sections?.map(s=><a key={s.key} className=\"scene-option section-fallback\" href={'/plays/'+play.slug+'/sections/'+s.key}>{s.label}</a>)}"+b);
fs.mkdirSync(path.join(root, 'components'), { recursive: true });
fs.writeFileSync(path.join(root, 'components/reader-markup.jsx'), `// Generated from public/index.html by scripts/prepare-reader.mjs.\nimport ReaderHero from './reader-hero.jsx';\nimport GlobalSearch from './global-search.jsx';\nimport AccountMenu from './account-menu.jsx';\nimport SiteLinks from './site-links.jsx';\nimport CommunityAnnotations from './community-annotations.jsx';\nimport { getClerkSettings } from '../lib/clerk-settings.js';
import SiteHeader from './site-header.jsx';
import SiteFooter from './site-footer.jsx';\nexport default function ReaderMarkup({play,initialScene}) {\nreturn <div id="reader-app" data-play={play.slug} data-play-title={play.title} data-text-url={\`/plays/\${play.slug}.json\`}>${markup}</div>;\n}\n`);
console.log('Prepared the Next.js reader from the static edition.');

import {fullTextPath} from '../lib/seo-urls.mjs';

export default function ReaderHero({play}) {
 return <section className="hero reader-title"><a className="reader-author" href={'/authors/'+play.authorId}>{play.author}</a><h1>{play.title}</h1><div className="reader-edition"><span id="edition-count">Opening the text…</span>{play.translator&&<span>{play.translator.startsWith('Uncredited (')?'English edition · '+play.translator.slice(12,-1):'Translated by '+play.translator}</span>}<span id="save-status" className="sr-only">Reading position saved on this device</span>{play.sections?.length>0&&<a href={fullTextPath(play.slug)}>Full text ↗</a>}</div></section>;
}

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {editions} from '../world-editions.mjs';
import {completeEditions} from '../complete-editions.mjs';
import {parseEdition} from '../lib/world-parser.mjs';
import {parseExpansion} from '../lib/expansion-parser.mjs';
import {getPlay} from '../lib/play-catalogue.js';
import {validateWork} from '../lib/work-validation.mjs';
import catalogue from '../public/catalogue.json' with {type:'json'};
import receipts from '../docs/world-editions-audit.json' with {type:'json'};
import {sourceLines} from '../public/annotation-anchors.js';
import {searchLibrary} from '../lib/library-search.mjs';
const endings={
 'an-ideal-husband':'Curtain',
 'lady-windermeres-fan':'Curtain',
 'ghosts':'The sun—the sun.',
 'hedda-gabler':'THE END',
 'the-three-sisters':'Curtain.',
 'the-bear':'Curtain.',
 'the-miser':'my dear casket',
 'the-imaginary-invalid':'according to their rank, as they came in.',
 'the-jew-of-malta':'[Exeunt.]',
 'edward-the-second':'Be witness of my grief and innocency. [Exeunt.',
 'pygmalion':'too godlike to be altogether agreeable.',
 'major-barbara':"Six o'clock tomorrow morning, my young friend.",
 'the-stronger':'(Curtain.)',
 'creditors':'(Curtain.)',
 'egmont':'the scene closes with a symphony of victory.)',
 'iphigenia-in-tauris':'Fare thee well!',
 'antigone':'Wisdom brings to age at last.',
 'oedipus-at-colonus':'All is ordered for the best.',
 'the-acharnians':'in thine honour, "Triumph, Triumph!"',
 'peace':'All who come with me shall have cakes galore.',
 'the-importance-of-being-earnest':'TABLEAU',
 'a-dolls-house':'[The sound of a door shutting is heard from below.]',
 'the-cherry-orchard':'Curtain.',
 'tartuffe':'And crown a lover noble and sincere.',
 'doctor-faustus':'Terminat hora diem; terminat auctor opus.',
 'arms-and-the-man':'What a man! What a man!',
 'miss-julia':'(Curtain.)',
 'faust-part-one':'Henry! Henry!',
 'oedipus-the-king':'Wait till free from pain and sorrow he has gained his final rest.',
 'the-frogs':'Battle, if battle they must, far away in their own fatherland.'
};
test('ten new playwrights have complete, reproducible public-domain editions with retained licenses and translation credits',()=>{
 assert.equal(editions.length,30);assert.equal(catalogue.authors.filter(author=>catalogue.plays.some(play=>play.authorId===author.id&&play.genre!=='Novel')).length,11);assert.equal(catalogue.plays.filter(play=>play.genre!=='Novel').length,68+completeEditions.length);assert.equal(receipts.length,30);
 for(const cfg of editions){
  const play=getPlay(cfg.slug);validateWork(play,catalogue.authors);
  const source=fs.readFileSync('sources/world/'+cfg.id+'.txt','utf8'),rdf=fs.readFileSync('sources/world/'+cfg.id+'.rdf','utf8'),receipt=receipts.find(r=>r.slug===cfg.slug),parsed=(cfg.expanded?parseExpansion:parseEdition)(fs.readFileSync('sources/world/'+cfg.id+'.html','utf8'),cfg);
  assert.match(source,/PROJECT GUTENBERG/i);assert.match(rdf,/Public domain in the USA/);
  assert.equal(fs.readFileSync('public'+play.sourceText,'utf8'),source);
  assert.equal(receipt.sourceSHA256,createHash('sha256').update(source).digest('hex'));if(cfg.anonymousPublication){assert.equal(receipt.anonymousPublication,1912);assert.equal(receipt.latestTextContributorDeath,null);assert.ok(receipt.anonymousPublication+71<=2026);assert.match(play.rightsNote,/anonymous translation was published/i);}else assert.ok(receipt.latestTextContributorDeath+71<=2026);
  assert.equal(play.translator,cfg.translator||null);assert.equal(play.rights,'public-domain');assert.ok(play.totalNotes>0);
  assert.deepEqual(play.scenes.map(s=>s.blocks),parsed.scenes.map(s=>s.blocks),cfg.slug);
  if(cfg.acts)assert.deepEqual([...new Set(play.scenes.filter(s=>s.actLabel!=='Afterword').map(s=>s.act))],Array.from({length:cfg.acts},(_,i)=>i+1));
  assert.ok(play.scenes.at(-1).blocks.at(-1).text.endsWith(endings[cfg.slug]),cfg.slug+' ending');
  for(const scene of play.scenes)for(const b of scene.blocks){assert.ok(!/End of Project Gutenberg|FULL PROJECT GUTENBERG|INTRODUCTORY NOTE/.test(b.text),cfg.slug);if(b.type==='speech'){assert.equal(typeof b.verse,'boolean');for(const unit of sourceLines(b.text,b.verse))assert.ok(unit.end-unit.start<=1200);}}
 }
});
test('new editions keep prose, verse and their real reading divisions distinct',()=>{
 assert.ok(getPlay('a-dolls-house').scenes.flatMap(s=>s.blocks).filter(b=>b.type==='speech').every(b=>b.verse===false));
 const faust=getPlay('faust-part-one');assert.equal(faust.scenes.length,28);assert.equal(faust.scenes[0].label,'Dedication');assert.equal(faust.scenes.at(-1).label,'Scene XXV');assert.ok(faust.scenes.flatMap(s=>s.blocks).some(b=>b.speaker==='FAUST'&&b.verse&&b.text.includes('\n')));
 const continuous=getPlay('oedipus-the-king');assert.match(continuous.structureLabel,/Continuous play/);assert.ok(continuous.scenes.length>1);
 const match=searchLibrary('Hide the Christmas Tree',{play:'a-dolls-house'});assert.ok(match.length);assert.equal(match[0].play,'a-dolls-house');
});

test('each additional playwright has three complete plays and relevant starting points',()=>{
 for(const author of catalogue.authors.filter(a=>a.id!=='william-shakespeare'&&editions.some(edition=>edition.authorId===a.id))){
  assert.ok(catalogue.plays.filter(p=>p.authorId===author.id).length>=3,author.name);
  assert.equal(author.starts.length,3);
  for(const item of author.starts)assert.ok(catalogue.plays.some(p=>p.slug===item.slug&&p.authorId===author.id));
 }
});
test('new source layouts retain dialogue, verse and interludes without importing advertisements',()=>{
 const blocks=slug=>getPlay(slug).scenes.flatMap(s=>s.blocks);
 const hedda=blocks('hedda-gabler');assert.equal(hedda[1].speaker,'MISS TESMAN');assert.match(hedda[1].text,/Upon my word/);assert.equal(hedda[2].speaker,'BERTA');assert.equal(hedda[4].type,'stage');
 const edward=blocks('edward-the-second');assert.ok(edward.some(b=>b.speaker==='BISH. OF COV'&&b.text.startsWith('To celebrate your father')));assert.ok(edward.some(b=>b.speaker==='FIRST P. MAN'&&b.text==='I can ride.'));assert.ok(edward.filter(b=>b.type==='speech').every(b=>b.verse&&b.text.split('\n').every(l=>l.length<200)));
 const iphigenia=blocks('iphigenia-in-tauris');assert.equal(iphigenia[1].speaker,'IPHIGENIA');assert.match(iphigenia[1].text,/boughs\nOf this old/);assert.equal(iphigenia.at(-1).speaker,'THOAS');
 assert.ok(getPlay('the-imaginary-invalid').scenes.some(s=>/interlude/i.test(s.label)));assert.ok(blocks('the-imaginary-invalid').some(b=>b.speaker==='PRAESES'));
 assert.equal(blocks('the-acharnians')[0].speaker,'DICAEOPOLIS');
 const pygmalion=getPlay('pygmalion');assert.equal(pygmalion.scenes.at(-1).actLabel,'Afterword');assert.match(pygmalion.scenes.at(-1).label,/Spoilers/);assert.equal(pygmalion.scenes.at(-1).blocks[0].speaker,'AUTHOR');
 for(const cfg of editions.filter(e=>e.expanded))for(const b of blocks(cfg.slug)){assert.ok(!/northumberland press|Interlinear Translations|Fifty-five volumes|PROJECT GUTENBERG|\[\d+\]/i.test(b.text),cfg.slug);if(b.type==='speech')assert.ok(b.speaker.length<40,cfg.slug);}
});

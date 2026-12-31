import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {preprocessIbsen} from '../lib/ibsen-source.mjs';
import {parseComplete} from '../lib/complete-parser.mjs';
import candidates from '../docs/ibsen-strindberg-candidates.json' with {type:'json'};
const edition=slug=>{const cfg=candidates.candidates.find(c=>c.slug===slug);return parseComplete(fs.readFileSync('sources/world/'+cfg.id+'.html','utf8'),cfg);};

test('a collected-edition leaf keeps two speaker labels and the reply between them',()=>{
 const html='<h2>ACT I</h2><div><span class="sc">First Man.</span> [<i>To Einar.</i>] What is he? <span class="sc">Einar.</span></div><div class="linegroup"><div class="group"><div class="line">A stranger.</div><div class="line">I know no more.</div></div></div>';
 const normalized=preprocessIbsen(html);
 assert.ok(normalized.indexOf('FIRST MAN.')<normalized.indexOf('What is he?'));
 assert.ok(normalized.indexOf('What is he?')<normalized.indexOf('EINAR.'));
 const result=parseComplete(normalized,{preprocessed:true,slug:'source-fixture',startHeading:'ACT I',verse:true,roles:{'FIRST MAN':'A man',EINAR:'Einar'}});
 const speeches=result.scenes.flatMap(s=>s.blocks).filter(b=>b.type==='speech');
 assert.deepEqual(speeches.map(b=>b.speaker),['FIRST MAN','EINAR']);
 assert.equal(speeches[0].text,'[To Einar.] What is he?');
 assert.equal(speeches[1].text,'A stranger.\nI know no more.');
});

test('corrected display text is retained once while footnotes and print matter stay out',()=>{
 const html='<div><span class="sc"><span class="htmlonly"><ins>Brand.</ins></span><span class="epubonly"><a>Brand.</a></span></span></div><div class="linegroup"><div class="group"><div class="line">One voice.</div></div></div><div class="footnote"><p>Editorial footnote.</p></div><div class="tnotes"><p>Transcriber’s Note.</p></div><div>Printed by <span class="sc">A Printer</span></div><div>A printer address</div>';
 const normalized=preprocessIbsen(html);
 assert.equal((normalized.match(/BRAND\./g)||[]).length,1);
 assert.match(normalized,/One voice/);
 assert.doesNotMatch(normalized,/Editorial footnote|Transcriber|Printer|address|BrandBrand/);
});

test('collected verse retains the opening voices and all five acts',()=>{
 const brand=edition('brand'),speech=brand.scenes.flatMap(s=>s.blocks).find(b=>b.type==='speech');
 assert.equal(speech.speaker,'THE PEASANT');assert.equal(speech.text,'Hullo, you stranger fellow, stay!\nWhere are you?');assert.equal(speech.verse,true);
 const peer=edition('peer-gynt');assert.deepEqual([...new Set(peer.scenes.map(s=>s.act))],[1,2,3,4,5]);
 assert.equal(peer.scenes.flatMap(s=>s.blocks).find(b=>b.type==='speech').speaker,'ÅSE');
 assert.equal(peer.scenes.at(-1).blocks.at(-1).text,'THE END.');
});

test('Strindberg cast and entrance directions do not become dialogue',()=>{
 const blocks=slug=>edition(slug).scenes.flatMap(s=>s.blocks);
 const link=blocks('the-link');assert.equal(link.find(b=>b.text==='THE SHERIFF and THE CONSTABLE').type,'stage');
 assert.equal(link.find(b=>b.type==='speech').speaker,'THE SHERIFF');
 const debit=blocks('debit-and-credit');assert.equal(debit[1].text,'THURE and his WIFE.');assert.equal(debit[1].type,'stage');assert.equal(debit[2].speaker,'THURE');
 const simoom=blocks('simoom');assert.equal(simoom.find(b=>b.text.startsWith('BISKRA enters.')).type,'stage');
 assert.equal(simoom.find(b=>b.type==='speech').speaker,'BISKRA');
 for(const slug of ['a-dream-play','the-link','simoom','debit-and-credit','after-the-fire'])assert.equal(blocks(slug).at(-1).text,'Curtain.');
});

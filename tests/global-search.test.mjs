import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeCatalogueQuery,searchCatalogue} from '../lib/catalogue-search.mjs';
import {searchEverything} from '../lib/global-search.js';
import {GET} from '../app/api/search/route.js';
import {getPlay} from '../lib/play-catalogue.js';
import {passageHref,passageFromURL} from '../public/passage-url.js';

const collection={
 authors:[{id:'other',name:'Another Writer',bio:'A friend of Portia.'},{id:'portia',name:'Portia',years:'1600–1660'},{id:'portia-jane',name:'Portia Jane'},{id:'moliere',name:'Molière'}],
 plays:[{slug:'description',title:'A Different Play',description:'A play about Portia.',authorId:'other'},{slug:'prefix',title:'Portia at Home',authorId:'portia'},{slug:'exact',title:'Portia',authorId:'portia'},{slug:'substring',title:'The Life of Portia',authorId:'portia-jane'},{slug:'school',title:'The School for Wives',authorId:'moliere'}]
};

test('global catalogue search ranks names and titles before partial matches and ignores description collisions',()=>{
 const result=searchCatalogue('Portia',{},collection);
 assert.deepEqual(result.writers.map(item=>item.id),['portia','portia-jane']);
 assert.deepEqual(result.plays.map(item=>item.slug),['exact','prefix','substring']);
 assert.equal(result.writers[0].works,2);
 assert.equal(result.writers[0].href,'/authors/portia');
 assert.equal(result.plays[0].href,'/plays/exact');
 assert.ok(!JSON.stringify(result).includes('A friend of'));
});

test('global metadata search handles accents, apostrophes, bounds and work or writer filters',()=>{
 assert.equal(normalizeCatalogueQuery('  MOLIÈRE’s  Plays  '),'molieres plays');
 assert.equal(searchCatalogue('moliere',{},collection).writers[0].name,'Molière');
 assert.deepEqual(searchCatalogue('Portia',{author:'other'},collection),{writers:[],plays:[]});
 assert.deepEqual(searchCatalogue('Portia',{play:'exact'},collection).plays.map(item=>item.slug),['exact']);
 assert.equal(searchCatalogue('Portia',{limit:1},collection).plays.length,1);
 assert.deepEqual(searchCatalogue('Portia',{limit:0},collection),{writers:[],plays:[]});
 for(const query of['','p',null])assert.deepEqual(searchCatalogue(query,{},collection),{writers:[],plays:[]});
});

test('global search API preserves passage results, adds writer and play destinations, and works without community storage',async()=>{
 const previous=process.env.DATABASE_URL;delete process.env.DATABASE_URL;
 try{
  const response=await GET(new Request('https://margin.invalid/api/search?q=Shakespeare'));
  assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');
  const data=await response.json();assert.ok(Array.isArray(data.results));assert.equal(data.writers[0].name,'William Shakespeare');assert.equal(data.writers[0].href,'/authors/william-shakespeare');assert.deepEqual(data.readers,[]);
  const hamlet=await searchEverything('Hamlet');assert.equal(hamlet.plays[0].slug,'hamlet');
  const lines=await searchEverything('Beneath your leafy');assert.ok(lines.results.length);
  const line=lines.results.find(item=>item.play==='iphigenia-in-tauris');assert.ok(line);assert.ok(line.end-line.start<=1200);assert.equal(passageFromURL(passageHref(line),getPlay(line.play)).quote,line.quote);
  assert.ok(!JSON.stringify(data).includes('author_id'));
  const empty=await searchEverything('a');assert.deepEqual(empty,{writers:[],plays:[],readers:[],results:[],communityUnavailable:false});
 }finally{if(previous===undefined)delete process.env.DATABASE_URL;else process.env.DATABASE_URL=previous;}
});

test('Austen novels are searchable and chapter links resolve to original prose',async()=>{
 const austen=await searchEverything('Jane Austen');
 assert.equal(austen.writers[0].href,'/authors/jane-austen');
 assert.equal(austen.writers[0].works,6);
 const opening=await searchEverything('single man in possession of a good fortune',{play:'pride-and-prejudice'});
 const passage=opening.results.find(item=>item.play==='pride-and-prejudice');
 assert.ok(passage);
 assert.equal(passage.scene,'chapter-1');
 assert.equal(passageFromURL(passageHref(passage),getPlay(passage.play)).quote,passage.quote);
 const emma=getPlay('emma');
 assert.deepEqual([1,2,3].map(volume=>emma.scenes.filter(chapter=>chapter.act===volume).length),[18,18,19]);
 assert.equal(emma.scenes[18].label,'Volume II · Chapter 1');
});

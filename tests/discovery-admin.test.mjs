import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {newDb} from 'pg-mem';
import {activityIdentity,validateActivity,recordActivity,summarizeActivity} from '../lib/site-activity.js';
import {annotationCoverage} from '../lib/annotation-coverage.mjs';
import {isSiteAdmin} from '../lib/admin-policy.js';
import {validateWork} from '../lib/work-validation.mjs';
import {searchLibrary} from '../lib/library-search.mjs';
import {passageHref,passageFromURL} from '../public/passage-url.js';
import {getPlay} from '../lib/play-catalogue.js';
import {presentationFor} from '../public/reading-presentation.js';
import {sourceLines} from '../public/annotation-anchors.js';
import catalogue from '../public/catalogue.json' with {type:'json'};

test('activity identities rotate daily without persisting IP, browser or account identifiers',()=>{
 const headers=new Headers({'x-real-ip':'203.0.113.4','user-agent':'A test browser'}),env={VERCEL:'1',MARGIN_ANALYTICS_SECRET:'test-secret',MARGIN_MODERATOR_USER_IDS:'owner'},day=new Date('2026-11-03T12:00:00Z');
 const a=activityIdentity(headers,'owner',env,day),b=activityIdentity(headers,'owner',env,new Date('2026-11-04'));
 assert.notEqual(a.visitor,b.visitor);assert.notEqual(a.network,b.network);assert.equal(a.account,b.account);assert.equal(a.admin,true);assert.equal(a.visitor.length,64);assert.ok(!JSON.stringify(a).includes('203.0.113'));assert.ok(!JSON.stringify(a).includes('owner'));
 assert.equal(activityIdentity(headers,null,{},day),null);assert.equal(activityIdentity(new Headers({'user-agent':'searchbot','x-real-ip':'203.0.113.4'}),null,env,day),null);
 assert.equal(activityIdentity(new Headers({'user-agent':'Browser','x-real-ip':'spoofed'}),null,env,day),null);
 assert.equal(isSiteAdmin('owner',{MARGIN_MODERATOR_USER_IDS:'owner'}),true);assert.equal(isSiteAdmin('owner-extra',{MARGIN_MODERATOR_USER_IDS:'owner'}),false);assert.equal(isSiteAdmin('owner',{MARGIN_MODERATOR_USER_IDS:'owner',MARGIN_ADMIN_USER_IDS:''}),false);
});

test('activity retries deduplicate, retention expires old data, and counts distinguish accounts from visitor-days',async()=>{
 const memory=newDb();memory.public.registerFunction({name:'char_length',args:['text'],returns:'integer',implementation:t=>t.length});memory.public.none(fs.readFileSync('db/002-community.sql','utf8'));memory.public.none(fs.readFileSync('db/007-site-activity.sql','utf8'));memory.public.none(fs.readFileSync('db/010-traffic-dimensions.sql','utf8'));const {Client}=memory.adapters.createPg(),db=new Client();await db.connect();
 const identity={day:'2026-11-03',visitor:'daily-a',network:'shared-network',account:'account-a',admin:false},event=validateActivity({id:'00000000-0000-4000-8000-000000000001',kind:'reading',area:'reader',play:'hamlet'});
 try{await db.query("INSERT INTO community_rate_limits(user_id,action,window_start,count) VALUES('old-visitor','activity','2026-09-01',1),('reader','annotate','2026-09-01',1)");await recordActivity(db,identity,event);assert.equal((await db.query("SELECT * FROM community_rate_limits WHERE action='activity'")).rows.length,0);assert.equal((await db.query("SELECT * FROM community_rate_limits WHERE action='annotate'")).rows.length,1);await recordActivity(db,identity,event);assert.equal((await db.query('SELECT * FROM site_activity')).rows.length,1);
 await recordActivity(db,{...identity,day:'2026-09-01'},{...event,id:'00000000-0000-4000-8000-000000000002'});await recordActivity(db,identity,{...event,id:'00000000-0000-4000-8000-000000000003'});assert.equal((await db.query('SELECT * FROM site_activity')).rows.length,2);
 }finally{await db.end();}
 const row={day:'2026-11-03',visitor_hash:'a',network_hash:'net',account_hash:'user',kind:'reading',play_slug:'hamlet',is_admin:false};
 const rows=[row,{...row,day:'2026-11-02',visitor_hash:'b'},{...row,visitor_hash:'admin',account_hash:'admin',is_admin:true},{...row,kind:'page'},{...row,kind:'save_error'}];
 const counts=summarizeActivity(rows,{days:7,now:new Date('2026-11-03')});assert.equal(counts.activeAccounts,1);assert.equal(counts.visitorDays,2);assert.equal(counts.views,1);assert.equal(counts.failures,1);assert.equal(counts.daily.at(-1).networks,1);assert.equal(summarizeActivity(rows,{days:7,includeOwn:true,now:new Date('2026-11-03')}).activeAccounts,2);
 for(const patch of [{kind:'admin'},{area:'secret'},{play:'../../private'},{id:'bad'}])assert.throws(()=>validateActivity({...event,...patch}));
});

test('coverage counts overlapping notes once, excludes stage directions and hidden or deleted reader notes',()=>{
 const play={slug:'fixture',title:'Fixture',scenes:[
  {id:'opening',label:'Opening',blocks:[{type:'stage',text:'Enter.'},{type:'speech',speaker:'A',text:'First line\nSecond line\nThird line',verse:true}],notes:[{block:1,start:0,end:10}]},
  {id:'second',act:1,scene:2,blocks:[{type:'speech',speaker:'A',text:'An unannotated passage.',verse:false}],notes:[]},
  {id:'entrance',label:'Entrance',blocks:[{type:'stage',text:'Enter.'}],notes:[]}
 ]};
 const reader=(start,end,status='visible')=>({play_slug:'fixture',scene:'opening',block_index:1,start_offset:start,end_offset:end,status});
 const c=annotationCoverage(play,[reader(0,10),reader(11,22),reader(23,33,'hidden'),reader(23,33,'deleted')],{includeSections:true});
 assert.equal(c.total,4);assert.equal(c.covered,2);assert.equal(c.readerNotes,2);assert.equal(c.sections,1);
 assert.deepEqual(c.sceneCoverage,[
  {id:'opening',name:'Opening',total:3,covered:2},
  {id:'second',name:'Act I · Scene 2',total:1,covered:0}
 ]);
});

test('library search returns exact bounded source anchors and keeps gated later-context out of the index',()=>{
 for(const query of ['to be, or not to be','Hath not a Jew','what’s in a name','merciful']){
  const results=searchLibrary(query);assert.ok(results.length,query);
  for(const r of results){const source=getPlay(r.play).scenes.find(s=>s.id===r.scene).blocks[r.block].text;assert.equal(source.slice(r.start,r.end),r.quote);assert.ok(r.end-r.start<=1200);assert.ok(passageFromURL(passageHref(r),getPlay(r.play)));}
 }
 assert.ok(searchLibrary('mercy',{play:'the-merchant-of-venice'}).every(r=>r.play==='the-merchant-of-venice'));assert.equal(searchLibrary('a').length,0);assert.equal(searchLibrary('mercy',{author:'not-an-author'}).length,0);
 const docs=JSON.parse(fs.readFileSync('public/search-index.json'));assert.ok(docs.some(d=>d.kind==='Annotation'));assert.ok(docs.every(d=>!('laterContext' in d)));
 const play=getPlay('the-merchant-of-venice'),anchor={play:play.slug,scene:'1-1',block:1,start:0,end:12};assert.equal(passageFromURL(passageHref(anchor),play).quote,play.scenes[0].blocks[1].text.slice(0,12));
 for(const url of ['/plays/x?p=-1.0.5#1-1','/plays/x?p=1.0.999999#1-1','/plays/x?p=1.0.12#unknown','/plays/x?p=0.0.5#1-1'])assert.equal(passageFromURL(url,play),null);
});

test('all introductions and audited selectable units exist; dumb show has source-preserving stage presentation',()=>{
 assert.equal(catalogue.plays.filter(p=>p.authorId==='william-shakespeare').length,38);
 for(const meta of catalogue.plays){assert.ok(meta.opening.length>50);const play=getPlay(meta.slug);for(const scene of play.scenes)for(const [i,b]of scene.blocks.entries())if(!presentationFor(play,scene,i).stage)for(const unit of sourceLines(b.text,b.verse))assert.ok(unit.end-unit.start<=1200);}
 const hamlet=getPlay('hamlet'),scene=hamlet.scenes.find(s=>s.id==='3-2');assert.equal(presentationFor(hamlet,scene,53).stage,true);assert.equal(scene.blocks[53].type,'speech');
});

test('a new three-act playwright can be validated and imported without overwriting a published edition',()=>{
 const author={id:'test-author',name:'Test Author',bio:'A test fixture.'},work={slug:'test-work',authorId:author.id,title:'Fixture',description:'An import fixture.',source:'https://example.org/source',rights:'public-domain',rightsNote:'Test only',characters:[],scenes:[1,2,3].map(act=>({id:'act-'+act,act,scene:1,label:'Act '+act,title:'Opening',blocks:[{type:'speech',speaker:'A',verse:false,text:'An exact source sentence.'}],notes:[]}))};
 assert.equal(validateWork(structuredClone(work),[author]).scenes.length,3);
 assert.throws(()=>validateWork({...work,scenes:[...work.scenes,work.scenes[0]]},[author]));
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'margin-import-')),script=path.resolve('scripts/import-work.mjs');
 try{fs.mkdirSync(path.join(folder,'works'));fs.writeFileSync(path.join(folder,'works/registry.json'),'[]');fs.writeFileSync(path.join(folder,'author-registry.json'),'[]');const bundle=path.join(folder,'bundle.json');fs.writeFileSync(bundle,JSON.stringify({author,work,sourceText:'Complete fixture source.',licenseText:'Public domain fixture.'}));
  const dry=JSON.parse(execFileSync(process.execPath,[script,bundle],{cwd:folder,encoding:'utf8'}));assert.equal(dry.written,false);assert.equal(fs.existsSync(path.join(folder,'public')),false);
  execFileSync(process.execPath,[script,bundle,'--write'],{cwd:folder});assert.ok(fs.readFileSync(path.join(folder,'public/texts/test-work.txt'),'utf8').includes('Public domain fixture.'));assert.equal(JSON.parse(fs.readFileSync(path.join(folder,'works/registry.json'))).length,1);assert.throws(()=>execFileSync(process.execPath,[script,bundle,'--write'],{cwd:folder,stdio:'pipe'}));
 }finally{fs.rmSync(folder,{recursive:true,force:true});}
});

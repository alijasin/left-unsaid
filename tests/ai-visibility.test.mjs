import test from 'node:test';
import assert from 'node:assert/strict';
import {trafficDimensions,isAIReferral} from '../lib/traffic-dimensions.js';
import {summarizeActivity} from '../lib/site-activity.js';
import {validAnnotationId,annotationPath,indexableAnnotation,annotationSitemapIds} from '../lib/annotation-pages.js';
import robots from '../app/robots.js';
const origin='https://leftunsaid.org',headers=new Headers({'user-agent':'Mozilla Desktop'});
test('AI referrers are distinct from search and lookalike domains',()=>{
 for(const [url,source] of [['https://chatgpt.com/share/x','ChatGPT'],['https://chat.openai.com','ChatGPT'],['https://www.perplexity.ai','Perplexity'],['https://copilot.microsoft.com','Copilot'],['https://gemini.google.com','Gemini'],['https://claude.ai','Claude'],['https://chatgpt.com.evil.example','Other referral'],['https://www.google.com','Google']]){
  assert.equal(trafficDimensions(headers,url,origin).source,source);
 }
 assert.equal(isAIReferral('ChatGPT'),true);assert.equal(isAIReferral('Google'),false);
});
test('AI totals respect period and admin filtering',()=>{
 const base={day:'2026-11-03',kind:'page',visitor_hash:'v',network_hash:'n',is_admin:false};
 const result=summarizeActivity([{...base,traffic_source:'ChatGPT'},{...base,traffic_source:'Perplexity'},{...base,traffic_source:'ChatGPT',is_admin:true},{...base,day:'2026-09-01',traffic_source:'Claude'}],{now:new Date('2026-11-03T12:00:00Z'),days:7});
 assert.equal(result.aiReferrals.views,2);assert.equal(result.aiReferrals.sources.length,2);
});
test('annotation URLs and indexing respect visibility and support',async()=>{
 const id='12345678-1234-4234-8234-123456789abc';
 assert.ok(validAnnotationId(id));assert.equal(validAnnotationId('../private'),false);
 assert.equal(annotationPath(id),'/annotations/'+id);
 assert.equal(indexableAnnotation({status:'hidden',editorial:true}),false);
 assert.equal(indexableAnnotation({status:'visible',editorial:false,upvotes:0}),false);
 assert.equal(indexableAnnotation({status:'visible',editorial:true}),true);
 assert.equal(indexableAnnotation({status:'visible',upvotes:1}),true);
 assert.deepEqual(await annotationSitemapIds({query:async()=>({rows:[{id},{id:'invalid'}]})}),[id]);
});
test('search bot groups retain private path exclusions',()=>{
 const rules=robots().rules;
 for(const agent of ['*','OAI-SearchBot','PerplexityBot']){
  const rule=rules.find(r=>r.userAgent===agent);assert.equal(rule.allow,'/');
  for(const path of ['/admin','/api/','/profile'])assert.ok(rule.disallow.includes(path));
 }
});

import {activityPage} from '../lib/activity-page.js';
test('public citation and section entries are counted without storing IDs',()=>{
 assert.deepEqual(activityPage('/annotations/12345678-1234-4234-8234-123456789abc'),{area:'annotation',play:null});
 assert.deepEqual(activityPage('/plays/hamlet/sections/3-1'),{area:'reader',play:'hamlet'});
 assert.deepEqual(activityPage('/plays/hamlet/text'),{area:'reader',play:'hamlet'});
 assert.deepEqual(activityPage('/admin'),{area:null,play:null});
});
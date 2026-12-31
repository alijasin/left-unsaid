import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {newDb} from 'pg-mem';
import {listModeratorUsers,userListOptions} from '../lib/moderator-users.js';

const options=userListOptions(new URLSearchParams());
test('user directory rejects guests and non-moderators before touching Clerk or storage',async()=>{
 let calls=0;const users={getUserList(){calls++;throw Error('Must not run');}},withDatabase=()=>{calls++;};
 for(const [viewer,status] of [[null,401],[{userId:'reader',canModerate:false},403]])await assert.rejects(listModeratorUsers({viewer,users,withDatabase,options}),{status});
 assert.equal(calls,0);
});

test('moderator directory includes non-contributors, has bounded pagination and omits authentication data',async()=>{
 const memory=newDb();memory.public.registerFunction({name:'char_length',args:['text'],returns:'integer',implementation:text=>text.length});for(const name of ['002-community.sql','004-reader-library.sql','005-play-library.sql','008-public-profiles.sql','009-comment-gifs.sql'])memory.public.none(fs.readFileSync('db/'+name,'utf8'));
 const {Client}=memory.adapters.createPg(),db=new Client();await db.connect();
 try{
  await db.query("INSERT INTO community_annotations(id,scene,block_index,start_offset,end_offset,quote,body,author_id,author_name,play_slug) VALUES('10000000-0000-4000-8000-000000000001','1-1',1,0,4,'Text','A test annotation.','author','Author','hamlet')");
  let requested;const data=[{id:'author',username:'Author',createdAt:1000,lastSignInAt:2000,privateMetadata:{marginNotesModerator:true,secret:'PRIVATE'},emailAddresses:[{emailAddress:'PRIVATE@invalid'}],externalAccounts:['PRIVATE']},{id:'new-reader',firstName:'New',lastName:'Reader',createdAt:3000,lastSignInAt:null,publicMetadata:{marginNotesModerator:true},unsafeMetadata:{marginNotesModerator:true}}];
  const result=await listModeratorUsers({viewer:{userId:'moderator',canModerate:true},users:{async getUserList(params){requested=params;return {data,totalCount:32};}},withDatabase:work=>work(db),options:userListOptions(new URLSearchParams('page=1&q=reader')),env:{}});
  assert.deepEqual(requested,{limit:25,offset:25,orderBy:'-created_at',query:'reader'});assert.equal(result.total,32);assert.equal(result.page,1);
  assert.equal(result.users[0].annotations,1);assert.equal(result.users[0].role,'Moderator');
  assert.equal(result.users[1].name,'New Reader');assert.equal(result.users[1].annotations,0);assert.equal(result.users[1].role,'Reader');assert.equal(result.users[1].lastSignInAt,null);
  for(const forbidden of ['PRIVATE','emailAddresses','privateMetadata','externalAccounts','unsafeMetadata','bookmarks','reading'])assert.ok(!JSON.stringify(result).includes(forbidden));
 }finally{await db.end();}
});

test('user page and search inputs reject invalid or unbounded requests',()=>{
 for(const q of ['page=-1','page=1.5','page=1e3','page=4001','page=Infinity','q='+('x'.repeat(121))])assert.throws(()=>userListOptions(new URLSearchParams(q)),{status:400});
 assert.deepEqual(userListOptions(new URLSearchParams('page=2&q=%20Reader%20')),{page:2,query:'Reader',limit:25});
});

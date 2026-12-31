import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {newDb} from 'pg-mem';
import {loadPlayStatistics,playStatistics} from '../lib/play-statistics.js';
import {getPlay} from '../lib/play-catalogue.js';
import catalogue from '../public/catalogue.json' with {type:'json'};

test('public play totals count one reading visit per browser-day and count annotated text only once',async()=>{
 const memory=newDb();
 memory.public.registerFunction({name:'char_length',args:['text'],returns:'integer',implementation:text=>text.length});
 for(const file of ['002-community.sql','004-reader-library.sql','005-play-library.sql','007-site-activity.sql'])memory.public.none(fs.readFileSync('db/'+file,'utf8'));
 const {Client}=memory.adapters.createPg(),db=new Client();await db.connect();
 try{
  const play=catalogue.plays.find(item=>item.slug==='the-merchant-of-venice'),empty=catalogue.plays.find(item=>item.slug==='hamlet');
  const events=[
   ['2026-11-05','browser-a','reading',play.slug],
   ['2026-11-05','browser-a','reading',play.slug],
   ['2026-11-05','browser-b','reading',play.slug],
   ['2026-10-07','browser-a','reading',play.slug],
   ['2026-10-06','too-old','reading',play.slug],
   ['2026-11-06','future','reading',play.slug],
   ['2026-11-05','view-only','page',play.slug],
   ['2026-11-05','browser-a','reading','macbeth'],
   ['2026-11-05','view-only','page',empty.slug]
  ];
  for(const [i,[day,visitor,kind,slug]] of events.entries())await db.query("INSERT INTO site_activity(event_id,day,visitor_hash,network_hash,kind,area,play_slug) VALUES($1,$2,$3,'private-network',$4,'reader',$5)",['10000000-0000-4000-8000-00000000000'+i,day,visitor,kind,slug]);
  const note=async(id,start,end,status)=>db.query("INSERT INTO community_annotations(id,scene,block_index,start_offset,end_offset,quote,body,author_id,author_name,play_slug,status) VALUES($1,'1-1',1,$2,$3,'Test','A fixture annotation.','private-author','Reader',$4,$5)",[id,start,end,play.slug,status]);
  await note('overlaps-editorial',0,12,'visible');
  await note('new-line',37,73,'visible');
  await note('duplicate-line',37,73,'visible');
  await note('hidden-line',76,121,'hidden');
  await note('deleted-line',76,121,'deleted');
  const rows=await loadPlayStatistics(db,new Date('2026-11-05T12:00:00Z'));
  const counts=playStatistics([play,empty],rows,getPlay);
  assert.deepEqual(counts[play.slug],{readingVisits:3,annotatedPassages:play.editorialPassages+1});
  assert.deepEqual(counts[empty.slug],{readingVisits:0,annotatedPassages:empty.editorialPassages});
  assert.equal(rows.visits.find(row=>row.play_slug==='macbeth').visits,1);
  for(const secret of ['browser-a','private-network','private-author','visitor_hash','account_hash','2026-11-05','overlaps-editorial'])assert.ok(!JSON.stringify(counts).includes(secret));
 }finally{await db.end();}
});

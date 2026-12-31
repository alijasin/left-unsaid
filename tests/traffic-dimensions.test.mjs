import test from 'node:test';
import assert from 'node:assert/strict';
import {trafficDimensions} from '../lib/traffic-dimensions.js';
import {summarizeActivity} from '../lib/site-activity.js';
const origin='https://leftunsaid.org';
test('traffic is classified without retaining URLs or browser strings',()=>{
 const h=new Headers({'user-agent':'Mozilla iPhone Mobile Safari'});
 assert.deepEqual(trafficDimensions(h,'https://www.google.com',origin),{source:'Google',device:'Phone'});
 assert.equal(trafficDimensions(h,'https://leftunsaid.org/plays/hamlet',origin).source,'Internal');
 assert.equal(trafficDimensions(h,'https://google.com.evil.example',origin).source,'Other referral');
 assert.equal(trafficDimensions(h,'',origin).source,'Direct');
 assert.equal(trafficDimensions(new Headers({'user-agent':'Mozilla iPad'}),'https://bing.com',origin).device,'Tablet');
});
test('breakdowns respect period and admin exclusion and retain unknown historical views',()=>{
 const base={day:'2026-11-03',kind:'page',visitor_hash:'v',network_hash:'n',is_admin:false};
 const result=summarizeActivity([{...base,traffic_source:'Google',device_type:'Phone',play_slug:'hamlet'},{...base},{...base,is_admin:true,traffic_source:'Bing'},{...base,kind:'reading',account_hash:'a'},{...base,day:'2026-11-02',kind:'reading',account_hash:'a'}],{now:new Date('2026-11-03T12:00:00Z'),days:7});
 assert.equal(result.returningAccounts,1);
 assert.deepEqual(result.sources,[{label:'Google',views:1},{label:'Unknown',views:1}]);
 assert.deepEqual(result.landingPages,[{label:'hamlet',views:1}]);
});

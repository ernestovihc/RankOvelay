import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{ normalizeDota,normalizeFaceit,dotaRank,sanitizeFaceit,faceitResults } from '../src/worker.mjs';
import {dotaResults} from '../public/rank-utils.mjs';
test('Dota account formats',()=>{
  assert.equal(normalizeDota('123456789'),'123456789');
  assert.equal(normalizeDota('https://www.dotabuff.com/players/123456789'),'123456789');
  assert.equal(normalizeDota('76561198083722517'),'123456789');
  assert.throws(()=>normalizeDota('https://evil.example/players/123456789'));
});
test('FACEIT input validation',()=>{
  assert.equal(normalizeFaceit('https://www.faceit.com/ru/players/Example'),'Example');
  assert.throws(()=>normalizeFaceit('https://faceit.com.evil.example/players/example'));
  assert.throws(()=>normalizeFaceit('../test'));
});
test('rank mapping',()=>{
  assert.deepEqual(dotaRank(61),{rank:'Ancient',stars:1,tier:61});
  assert.equal(dotaRank(null),null);
  assert.equal(dotaRank(66),null);
  assert.equal(dotaRank(80).rank,'Immortal');
});
test('only necessary FACEIT fields',()=>{
  assert.deepEqual(sanitizeFaceit({games:{cs2:{faceit_elo:2150,skill_level:10}},secret:'ignore'}),{elo:2150,level:10});
  assert.equal(sanitizeFaceit({games:{}}),null);
});
test('reject method, invalid input and missing bindings',async()=>{
  assert.equal((await worker.fetch(new Request('https://test.example/api/faceit',{method:'POST'}),{},{})).status,405);
  assert.equal((await worker.fetch(new Request('https://test.example/api/dota?id=bad'),{},{})).status,400);
  assert.equal((await worker.fetch(new Request('https://test.example/api/dota?id=123'),{},{})).status,503);
});

test('ranked Dota history: sort, deduplicate, team, missing result',()=>{
 const m=(id,slot,win,lobby=7)=>({match_id:id,start_time:id,lobby_type:lobby,player_slot:slot,radiant_win:win});
 assert.deepEqual(dotaResults([m(1,0,true),m(2,128,true),m(3,0,false,0),m(4,128,false),m(4,128,false),m(5,0,null)]),[null,'W','L','W']);
 assert.throws(()=>dotaResults({}));
});
test('FACEIT history: correct faction, unknown winner, skip unfinished and other games',()=>{
 const id='user';const m=(n,winner,extra={})=>({game_id:'cs2',match_id:String(n),finished_at:n,status:'FINISHED',teams:{faction1:{players:[{player_id:id}]},faction2:{players:[{player_id:'other'}]}},results:{winner},...extra});
 assert.deepEqual(faceitResults({items:[m(1,'faction1'),m(2,'faction2'),m(3,'nobody'),m(4,'faction1',{status:'CANCELLED'}),m(5,'faction1',{game_id:'csgo'})]},id),[null,'L','W']);
 assert.throws(()=>faceitResults({},id));
});
test('FACEIT history error preserves rating and keeps credentials on upstream',async()=>{
 const originalFetch=globalThis.fetch,originalCaches=globalThis.caches;
 const requests=[];
 const playerId='12345678-1234-1234-1234-123456789abc';
 globalThis.caches={default:{match:async()=>undefined,put:async()=>{}}};
 globalThis.fetch=async(url,opts)=>{
  requests.push([url,opts]);
  return requests.length===1?Response.json({player_id:playerId,games:{cs2:{faceit_elo:1474,skill_level:7}}}):new Response(null,{status:503});
 };
 try{
  const limiter={limit:async()=>({success:true})};
  const response=await worker.fetch(new Request('https://test.example/api/faceit?id=Ernestovich'),{CLIENT_LIMIT:limiter,UPSTREAM_LIMIT:limiter,FACEIT_API_KEY:'test-only'},{waitUntil(){}});
  assert.equal(response.status,200);const body=await response.json();
  assert.equal(body.elo,1474);assert.equal(body.historyStatus,'unavailable');assert.equal(body.results,undefined);
  assert.equal(requests.length,2);
  assert.equal(requests[1][0],'https://open.faceit.com/data/v4/players/'+playerId+'/history?game=cs2&limit=20&from=0');
  for(const [url,opts] of requests){assert.equal(new URL(url).host,'open.faceit.com');assert.equal(opts.redirect,'manual');}
  assert.ok(!JSON.stringify(body).includes('test-only'));
 }finally{globalThis.fetch=originalFetch;globalThis.caches=originalCaches;}
});

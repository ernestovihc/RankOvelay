import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{ normalizeDota,normalizeFaceit,dotaRank,sanitizeFaceit } from '../src/worker.mjs';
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

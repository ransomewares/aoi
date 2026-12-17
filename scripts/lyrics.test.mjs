import test from 'node:test';
import assert from 'node:assert/strict';
import '../web/lrc.js';
const {parse,active,link,ms,units}=globalThis.aoiLrc;
test('enhanced LRC preserves sung word boundaries, spaces and copies',()=>{
 const rows=parse('[ar:sample]\n[offset:+120]\n[00:03.5][01:00.50]<00:03.50>first <00:04.25>next!<00:05.00>');
 assert.equal(rows.length,2);
 assert.deepEqual(rows[0].words,[[3620,4370,'first '],[4370,5120,'next!']]);
 assert.equal(rows[1].words[1][0],61370);
 assert.equal(rows[1].text,'first next!');
 assert.equal(rows[1].end,62120)
});
test('mixed timestamp precision, negative offset, duplicate stamps and seeking',()=>{
 const r=parse('[offset:-50]\n[00:07:15]test\n[00:02.244]first\n[00:07.15]last');
 assert.deepEqual(r.map(x=>x.t),[2194,7100,7100]);
 for(const [t,i] of [[0,-1],[2194,0],[7100,2],[8000,2],[7099,0]])assert.equal(active(r,t),i);
 assert.equal(ms('01:02:03.005'),3723005);assert.equal(ms('2.5s'),2500);assert.equal(ms('120ms'),120)
});
test('no estimated word timings for plain, incomplete or reversed input',()=>{
 assert.equal(parse('plain')[0].t,null);
 assert.equal(parse('[00:10.00]two words')[0].words,undefined);
 assert.equal(parse('[00:10.00]<00:10.00>one <00:09.00>two')[0].words,undefined);
 assert.equal(parse('[00:10.00]a <00:11.00>b')[0].words[1][1],null);
 assert.throws(()=>parse('a'.repeat(511)));
 assert.throws(()=>parse('[00:01]'.repeat(1501)+'x'));
 assert.throws(()=>parse('<!DOCTYPE tt><tt/>'))
});
test('translation checks line count or uses near timestamps',()=>{
 const src=parse('[00:03]A\n[00:05]B');
 assert.equal(link(src,parse('один')),null);
 assert.equal(link(src,parse('один\nдва'))[1].translation,'два');
 assert.equal(link(src,parse('[00:05.180]два'))[1].translation,'два');
 assert.equal(link(src,parse('[00:07.000]опоздание')),null)
});
test('tapping retains punctuation and original scripts',()=>{
 for(const t of ['«Слово» или два?', '夢と音楽。', 'one, two…'])assert.equal(units(t).join(''),t)
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const scope={};
for(const name of ['sequence','journal'])runInNewContext(readFileSync(new URL('../web/'+name+'.js',import.meta.url),'utf8'),scope);
const {shuffleTracks,playbackMillis,firstDay}=scope;
function random(seed){
 return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)
}
test('smart shuffle preserves songs, spaces artists and avoids recent titles',()=>{
 const rows=Array.from({length:8202},(_,i)=>({key:String(i),artist:'band '+i%200}));
 for(let i=1;i<=5;i++){
  const result=shuffleTracks(rows,true,rows[0],rows.slice(0,200).map(x=>x.key),random(i));
  assert.equal(result.length,rows.length);
  assert.equal(new Set(result).size,rows.length);
  assert.equal(rows[0].key,'0');
  assert.ok(result.slice(0,100).every(t=>+t.key>=200));
  assert.notEqual(result[0].artist,rows[0].artist);
  assert.ok(result.slice(1,5000).every((t,i)=>t.artist!==result[i].artist));
 }
});
test('single artist, one track, repeat boundary and normal shuffle',()=>{
 const a={key:'a',artist:'same'},b={key:'b',artist:'Same'};
 assert.equal(shuffleTracks([a,b],true,a,[],random(3))[0],b);
 assert.equal(shuffleTracks([a],true,a,[],random(2))[0],a);
 assert.equal(shuffleTracks([],true,a,[]).length,0);
 assert.equal(shuffleTracks([a,b],false,b,[],()=>0)[0],b)
});
test('statistics use elapsed listening time and reject seeks and sleep',()=>{
 const a={now:1,pos:4,rate:1.5};
 assert.equal(playbackMillis(a,{now:1001,pos:5.5}),1000);
 assert.equal(playbackMillis({...a,rate:.5},{now:1001,pos:4.5}),1000);
 assert.equal(playbackMillis(a,{now:11,pos:131}),0);
 assert.equal(playbackMillis(a,{now:45,pos:2}),0);
 assert.equal(playbackMillis(a,{now:180001,pos:274}),0)
});
test('recap windows use inclusive local calendar days',()=>{
 assert.equal(firstDay('7',new Date(2026,0,3)),'2025-12-28');
 assert.equal(firstDay('30',new Date(2024,2,1)),'2024-02-01');
 assert.equal(firstDay('year',new Date(2026,11,15)),'2026-01-01');
 assert.equal(firstDay('all'),'')
});

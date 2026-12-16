import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {record,snapshot,validReport} from './insights.mjs'
import worker from './worker.mjs'
function store(){
 const sql=new DatabaseSync(':memory:')
 sql.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'))
 return {
  prepare(q){return {bind(...values){
   const stmt=sql.prepare(q)
   const params=q.includes('?1')?[Object.fromEntries(values.map((v,i)=>['?'+(i+1),v]))]:values
   return {first:()=>stmt.get(...params),run:()=>({meta:stmt.run(...params)}),all:()=>({results:stmt.all(...params)})}
  }}},
  batch:stmts=>stmts.map(stmt=>stmt.all())
 }
}
test('UTC windows, activity across midnight, daily totals, returning installations and versions',async()=>{
 const db=store(),day=Math.floor(Date.now()/86400000),now=day*86400+40
 const post=(id,ago,sec,offset=0,v='4.2.0',playing=true)=>record(db,id,{seconds:sec,playing,version:v},now-86400*ago-offset)
 await post('a',14,12);await post('b',14,20)
 await post('a',7,60)
 await post('a',0,4,50);await post('b',0,20,45)
 await post('a',0,82,3,'4.2.1',false)
 await post('a',0,55,2,'4.2.1',false)
 await post('c',0,29);await post('d',40,3000)
 const stats=await snapshot(db,now)
 assert.equal(stats.dau,2);assert.equal(stats.wau,3);assert.equal(stats.mau,3)
 assert.equal(stats.seconds,227);assert.equal(stats.days.at(-1).fresh,1)
 assert.equal(stats.listeners,1);assert.equal(stats.online,3);assert.equal(stats.playing,2)
 assert.equal(stats.retention.returned,1);assert.equal(stats.retention.eligible,2)
 assert.equal(stats.versions.find(x=>x.version==='4.2.1').n,1)
 assert.equal((await snapshot(db,now+301,true)).online,0)
})
test('owner disabled by default, telemetry rejects identity, bad counts and unexpected fields',async()=>{
 const item={seconds:31,day:1,version:'4.2.0',playing:false,id:'a'.repeat(32)}
 assert.ok(validReport(item))
 for(const o of [{seconds:-1},{seconds:86401},{id:'user'},{day:'1'},{uid:1},{version:'<script>'},{playing:'false'}])
  assert.ok(!validReport({...item,...o}))
 for(const path of ['/admin','/admin/data','/admin/sign-in']){
  assert.equal((await worker.fetch(new Request('https://example.test'+path),{})).status,404)
 }
})

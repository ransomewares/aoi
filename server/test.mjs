import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker from './worker.mjs'
const sql=new DatabaseSync(':memory:')
sql.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'))
const env={OSU_CLIENT_ID:'42',OSU_CLIENT_SECRET:'fixture',DB:{
 prepare(q){return {bind(...args){const s=sql.prepare(q);return {first:()=>s.get(...args),run:()=>({meta:s.run(...args)})}}}},
 batch(a){return a.map(s=>s.run())}
}}
let uid=101
const host='https://aoi-sync.example.workers.dev'
const run=(url,method='GET',token='',body,headers={})=>worker.fetch(new Request(host+url,{method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+token,...headers},body:body?JSON.stringify(body):undefined}),env)
globalThis.fetch=async (url,opts)=>{
 if(url==='https://osu.ppy.sh/oauth/token'){
  assert.equal(opts.body.get('redirect_uri'),host+'/oauth/callback')
  assert.equal(opts.body.get('code'),'fake-code')
  return Response.json({access_token:'provider-only'})
 }
 assert.equal(url,'https://osu.ppy.sh/api/v2/me')
 assert.equal(opts.headers.Authorization,'Bearer provider-only')
 return Response.json({id:uid,username:'test'})
}
const hex=b=>Buffer.from(b).toString('hex')
async function login(){
 const verifier=hex(crypto.getRandomValues(new Uint8Array(32)))
 const challenge=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)))
 const start=await run('/oauth/start?challenge='+challenge)
 const next=new URL(start.headers.get('Location'))
 assert.equal(next.searchParams.get('scope'),'identify')
 const cb='/oauth/callback?code=fake-code&state='+next.searchParams.get('state')
 assert.equal((await run(cb)).status,400)
 const cookie={Cookie:start.headers.get('Set-Cookie').split(';')[0]}
 const html=await (await run(cb,'GET','',null,cookie)).text()
 assert.equal((await run(cb,'GET','',null,cookie)).status,400)
 const pin=html.match(/<strong>(\d+)<\/strong>/)[1]
 assert.equal((await run('/v1/finish','POST','',{verifier:'0'.repeat(64),pin})).status,401)
 const data=await (await run('/v1/finish','POST','',{verifier,pin})).json()
 assert.equal(data.id,uid)
 assert.match(data.token,/^[0-9a-f]{64}$/)
 assert.equal((await run('/v1/finish','POST','',{verifier,pin})).status,401)
 return data.token
}
const endpoint='/v1/profile',profile={likes:['s1','s456'],books:[{id:'abcdefgh',name:'one',keys:['s1']}],theme:'rose',shape:'wide'}
const token=await login()
assert.equal((await run(endpoint)).status,401)
assert.equal((await run(endpoint,'PUT',token,profile,{'If-Match':'0'})).status,200)
assert.equal((await run(endpoint,'PUT',token,profile,{'If-Match':'0'})).status,409)
assert.equal((await run(endpoint,'PUT',token,{...profile,root:'private'},{'If-Match':'1'})).status,422)
const second=await login()
assert.deepEqual((await (await run(endpoint,'GET',second)).json()).profile,profile)
uid=202
const other=await login()
assert.equal((await (await run(endpoint,'GET',other)).json()).profile,null)
assert.equal((await run('/v1/logout','POST',token)).status,200)
assert.equal((await run(endpoint,'GET',token)).status,401)
assert.equal((await run(endpoint,'DELETE',second)).status,200)
assert.equal((await run(endpoint,'GET',second)).status,401)
assert.equal((await run(endpoint,'GET',other)).status,200)
assert.equal(sql.prepare('SELECT count(*) n FROM profiles').get().n,0)
await worker.scheduled(null,env)
console.log('PASS: OAuth mock, browser state, code replay, verifier, two devices, account isolation, revision checks, privacy, logout, erasure')

// Verify the same merge that the desktop app runs when a second writer wins.
await import('../web/sync.js')
const local={...profile,likes:['s1','s777'],theme:'sea'}
const cloud={...profile,likes:['s1','s456','s99'],shape:'fit'}
const merged=globalThis.aoiMerge(profile,local,cloud)
assert.deepEqual(merged.likes.sort(),['s1','s777','s99'])
assert.equal(merged.shape,'fit')
assert.equal(merged.theme,'sea')
console.log('PASS: merged concurrent offline changes and removals')

// This models data size and separation, not the throughput of a hosted service.
if(process.argv.includes('--profiles')){
 const statement=sql.prepare('INSERT INTO sessions(hash,uid,name,expires) VALUES (?,?,?,?)')
 for(let i=1;i<=1000;i++){
  const key=i.toString(16).padStart(64,'0')
  const hash=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key)))
  statement.run(hash,1000+i,'test',Math.floor(Date.now()/1000)+3600)
  const likes=Array.from({length:2000},(_,j)=>'s'+(i*10000+j))
  const item={...profile,likes,books:[{id:'00000000',name:'test',keys:likes.slice(0,200)}]}
  assert.equal((await run(endpoint,'PUT',key,item,{'If-Match':'0'})).status,200)
  const saved=await (await run(endpoint,'GET',key)).json()
  assert.equal(saved.id,1000+i)
  assert.deepEqual(saved.profile,item)
 }
 const bytes=sql.prepare('SELECT page_count*page_size AS bytes FROM pragma_page_count(),pragma_page_size()').get().bytes
 console.log('PASS: 1000 isolated profiles, 2000 likes and one 200-track playlist each, SQLite size',bytes)
}

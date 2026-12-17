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
let uid=101,failAt=''
const host='https://aoi-sync.example.workers.dev'
const run=(url,method='GET',token='',body,headers={})=>worker.fetch(new Request(host+url,{method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+token,...headers},body:body?JSON.stringify(body):undefined}),env)
globalThis.fetch=async (url,opts)=>{
 assert.equal(opts.redirect,'manual')
 if(failAt&&url.endsWith(failAt))return new Response('internal-only',{status:307,headers:{Location:'https://example.invalid/'}})
 if(url==='https://osu.ppy.sh/oauth/token'){
  assert.equal(opts.body.get('client_id'),'42')
  assert.equal(opts.body.get('client_secret'),'fixture')
  assert.equal(opts.body.get('redirect_uri'),host+'/oauth/callback')
  assert.equal(opts.body.get('code'),'fake-code')
  return Response.json({access_token:'provider-only'})
 }
 assert.equal(url,'https://osu.ppy.sh/api/v2/me')
 assert.equal(opts.headers.Authorization,'Bearer provider-only')
 return Response.json({id:uid,username:'test'})
}
const hex=b=>Buffer.from(b).toString('hex')
async function login(lang='ru',updates=false){
 const verifier=hex(crypto.getRandomValues(new Uint8Array(32)))
 const challenge=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)))
 const start=await run('/oauth/start?challenge='+challenge+'&lang='+lang+(updates?'&updates=1':''))
 const next=new URL(start.headers.get('Location'))
 assert.equal(next.searchParams.get('scope'),'identify')
 assert.equal(next.searchParams.get('client_id'),'42')
 const cb='/oauth/callback?code=fake-code&state='+next.searchParams.get('state')
 assert.equal((await run(cb)).status,400)
 const cookie={Cookie:start.headers.getSetCookie().map(s=>s.split(';')[0]).join('; ')}
 const reply=await run(cb,'GET','',null,cookie)
 const html=await reply.text()
 assert.equal(html.includes('https://github.com/ransomewares/aoi/releases/latest'),!updates&&!failAt)
 if(!updates&&!failAt)assert.ok(html.includes(lang==='en'?'Update aoi':'Обновить aoi'))
 assert.equal(reply.headers.get('Content-Language'),lang)
 if(lang==='en')assert.match(html,/Enter this code only in your aoi player/)
 assert.equal((await run(cb,'GET','',null,cookie)).status,400)
 if(failAt){
  assert.equal(reply.status,502)
  assert.match(html,failAt==='oauth/token'?/Обмен кода · HTTP 307/:/Загрузка профиля osu! · HTTP 307/)
  assert.doesNotMatch(html,/internal-only|example\.invalid|fake-code|provider-only|fixture|<strong>/)
  return
 }
 assert.equal(reply.status,200)
 const pin=html.match(/<strong>(\d+)<\/strong>/)[1]
 assert.equal((await run('/v1/finish','POST','',{verifier:'0'.repeat(64),pin})).status,401)
 const data=await (await run('/v1/finish','POST','',{verifier,pin})).json()
 assert.equal(data.id,uid)
 assert.match(data.token,/^[0-9a-f]{64}$/)
 assert.equal((await run('/v1/finish','POST','',{verifier,pin})).status,401)
 return data.token
}
const endpoint='/v1/profile',profile={likes:['s1','s456'],books:[{id:'abcdefgh',name:'one',keys:['s1']}],theme:'teto',shape:'vinyl'}
for(const [id,secret,idOK,secretOK] of [
 [' 42\n',' fixture ',true,true],['','fixture',false,true],['42','   ',true,false],['bad','fixture',false,true],['42','42',true,false]
]){
 const cfg={...env,OSU_CLIENT_ID:id,OSU_CLIENT_SECRET:secret}
 const result=await worker.fetch(new Request(host+'/health'),cfg)
 assert.deepEqual(await result.json(),{app:'aoi',configured:idOK&&secretOK,callback:host+'/oauth/callback',clientIdReady:idOK,clientSecretReady:secretOK})
 if(!(idOK&&secretOK))assert.equal((await worker.fetch(new Request(host+'/oauth/start'),cfg)).status,503)
}
for(failAt of ['oauth/token','api/v2/me'])await login()
failAt=''
const token=await login()
assert.equal((await run(endpoint)).status,401)
assert.equal((await run(endpoint,'PUT',token,profile,{'If-Match':'0'})).status,200)
assert.equal((await run(endpoint,'PUT',token,profile,{'If-Match':'0'})).status,409)
assert.equal((await run(endpoint,'PUT',token,{...profile,root:'private'},{'If-Match':'1'})).status,422)
const second=await login('en')
assert.deepEqual((await (await run(endpoint,'GET',second)).json()).profile,profile)
uid=202
const other=await login('ru',true)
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
const saved={id:'a'.repeat(36),name:'Drop',key:'s100',ms:7000,first:false}
const secondPin={...saved,id:'b'.repeat(36),ms:29000,first:true}
const pinned={...profile,moments:[saved]}
const mixed=aoiMerge(pinned,{...pinned,moments:[{...saved,name:'Edited'}]},{...pinned,moments:[saved,secondPin]})
assert.deepEqual(mixed.moments,[{...saved,name:'Edited'},secondPin])
assert.deepEqual(aoiMerge(pinned,pinned,{...profile,moments:[]}).moments,[])
const {sharePage}=await import('./shared.mjs')
const preview=await sharePage(new URL(host+'/song/42?t=83.5&fx=2'),true,{id:42,title:'Song <script>',artist:'A & B'}).text()
assert.ok(preview.includes('Song &lt;script&gt; · A &amp; B'))
assert.ok(preview.includes('aoi://song/42?t=83.5&amp;fx=2'))
assert.ok(preview.includes('Nightcore')&&preview.includes('1:23'))
assert.ok(!preview.includes('Song <script>'))
const offlinePage=await sharePage(new URL(host+'/song/42?t=83.5&fx=2&v=m321&title=%3Cimg%3E&artist=A%26B'),true).text()
assert.ok(offlinePage.includes('&lt;img&gt; · A&amp;B'))
assert.ok(offlinePage.includes('aoi://song/42?t=83.5&amp;fx=2&amp;v=m321'))
assert.ok((await (await run('/listen','GET')).text()).includes('aoi://room/'))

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

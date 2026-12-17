import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash,randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {Miniflare,convertV4MiniflareOptions,Response} from 'miniflare'

// Use the pinned Cloudflare runtime and a local D1. No login or live keys needed.
test('Workers can exchange the authorization code and synchronize a profile',async()=>{
 const origin='https://aoi-sync.example.workers.dev'
 const config=JSON.parse(readFileSync(new URL('./wrangler.jsonc',import.meta.url),'utf8'))
 const calls=[]
 let userId=42
 const mf=new Miniflare(convertV4MiniflareOptions({
  modules:['worker','insights','admin','dashboard','rooms','shared'].map(name=>({type:'ESModule',path:fileURLToPath(new URL('./'+name+'.mjs',import.meta.url))})),
  durableObjects:{ROOMS:{className:'ListeningRoom',useSQLite:true}},
  compatibilityDate:config.compatibility_date,cf:false,host:'127.0.0.1',
  bindings:{OSU_CLIENT_ID:'42',OSU_CLIENT_SECRET:'fixture',AOI_OWNER_ID:'42'},d1Databases:['DB'],
  async outboundService(req){
   calls.push(req.url)
   if(req.url==='https://osu.ppy.sh/oauth/token'){
    const form=new URLSearchParams(await req.text())
    assert.equal(form.get('redirect_uri'),origin+'/oauth/callback')
    assert.equal(form.get('client_secret'),'fixture')
    assert.equal(form.get('code'),'test-code')
    return Response.json({access_token:'test-token'})
   }
   assert.equal(req.url,'https://osu.ppy.sh/api/v2/me')
   assert.equal(req.headers.get('authorization'),'Bearer test-token')
   return Response.json({id:userId,username:'test'})
  }
 }))
 try{
  const db=await mf.getD1Database('DB')
  const schema=readFileSync(new URL('./schema.sql',import.meta.url),'utf8')
  await db.exec(schema.replace(/\s+/g,' ').replaceAll(';',';\n').trim())
  const verifier=randomBytes(32).toString('hex')
  const challenge=createHash('sha256').update(verifier).digest('hex')
  const start=await mf.dispatchFetch(origin+'/oauth/start?challenge='+challenge,{redirect:'manual'})
  assert.equal(start.status,302)
  const next=new URL(start.headers.get('location'))
  const callback=origin+'/oauth/callback?code=test-code&state='+next.searchParams.get('state')
  const response=await mf.dispatchFetch(callback,{headers:{cookie:start.headers.get('set-cookie').split(';')[0]}})
  assert.equal(response.status,200)
  assert.deepEqual(calls,['https://osu.ppy.sh/oauth/token','https://osu.ppy.sh/api/v2/me'])
  const pin=(await response.text()).match(/<strong>(\d{8})<\/strong>/)?.[1]
  assert.ok(pin)
  const finish=await mf.dispatchFetch(origin+'/v1/finish',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({pin,verifier})})
  assert.equal(finish.status,200)
  const {token,id}=await finish.json()
  assert.equal(id,42)
  const headers={Authorization:'Bearer '+token,'Content-Type':'application/json','If-Match':'0'}
  const profile={likes:['s100'],books:[],shape:'wide',theme:'rose'}
  const saved=await mf.dispatchFetch(origin+'/v1/profile',{method:'PUT',headers,body:JSON.stringify(profile)})
  assert.equal(saved.status,200)
  const loaded=await mf.dispatchFetch(origin+'/v1/profile',{headers})
  assert.deepEqual((await loaded.json()).profile,profile)
  const data=origin+'/admin/data'
  assert.equal((await mf.dispatchFetch(data,{headers})).status,401)
  const ping={day:Math.floor(Date.now()/86400000),id:'6'.repeat(32),version:'4.2.0',playing:true,seconds:61}
  const send=event=>mf.dispatchFetch(origin+'/v1/usage',{method:'POST',headers:{Origin:'http://tauri.localhost','Content-Type':'application/json'},body:JSON.stringify(event)})
  assert.equal((await send({...ping,title:'private'})).status,400)
  assert.equal((await send(ping)).status,204)
  assert.equal((await send(ping)).status,204)
  const startOwner=await mf.dispatchFetch(origin+'/admin/sign-in',{redirect:'manual'})
  const state=new URL(startOwner.headers.get('location')).searchParams.get('state')
  const auth=()=>mf.dispatchFetch(origin+'/oauth/callback?code=test-code&state='+state,{redirect:'manual',headers:{cookie:startOwner.headers.get('set-cookie').split(';')[0]}})
  const ok=await auth()
  assert.equal(ok.status,303)
  assert.equal((await auth()).status,400)
  const ownerCookie=ok.headers.get('set-cookie')
  assert.match(ownerCookie,/Secure; HttpOnly; SameSite=Lax/)
  const access={cookie:ownerCookie.split(';')[0],'X-Aoi-Dashboard':'1'}
  const read=()=>mf.dispatchFetch(data,{headers:access})
  const summary=await read()
  assert.equal(summary.status,200)
  const stats=await summary.json()
  assert.equal(stats.dau,1);assert.equal(stats.seconds,61);assert.equal(stats.playing,1)
  assert.equal(stats.days.at(-1).fresh,1);assert.equal(stats.listeners,1)
  assert.ok(!JSON.stringify(stats).includes(ping.id))
  const logOut=await mf.dispatchFetch(origin+'/admin/logout',{method:'POST',headers:{...access,origin},redirect:'manual'})
  assert.equal(logOut.status,303)
  assert.equal((await read()).status,401)
  userId=99
  const other=await mf.dispatchFetch(origin+'/admin/sign-in',{redirect:'manual'})
  const otherState=new URL(other.headers.get('location')).searchParams.get('state')
  const reject=await mf.dispatchFetch(origin+'/oauth/callback?code=test-code&state='+otherState,{redirect:'manual',headers:{cookie:other.headers.get('set-cookie').split(';')[0]}})
  assert.equal(reject.status,403)
  assert.equal(reject.headers.get('set-cookie'),null)
  assert.equal((await db.prepare('select count(*) as n from admin_sessions').first()).n,0)
  assert.equal((await db.prepare('select count(*) as n from sessions').first()).n,1)
  // An old player editing likes must not erase a newer player's moments.
  const bookmark={id:'a'.repeat(36),name:'Drop',key:'s100',ms:7500,first:true}
  const profileUrl=origin+'/v1/profile?edition=43'
  const write=(rev,p)=>mf.dispatchFetch(profileUrl,{method:'PUT',headers:{...headers,'If-Match':String(rev)},body:JSON.stringify(p)})
  assert.equal((await write(1,{...profile,moments:[bookmark]})).status,200)
  assert.equal((await write(2,{...profile,moments:[{...bookmark,ms:-100}]})).status,422)
  assert.equal((await write(2,{...profile,likes:[]})).status,200)
  assert.deepEqual((await (await mf.dispatchFetch(profileUrl,{headers})).json()).profile.moments,[bookmark])
  assert.equal((await (await mf.dispatchFetch(origin+'/v1/profile',{headers})).json()).profile.moments,undefined)
  const guest=randomBytes(32).toString('hex')
  await db.prepare('INSERT INTO sessions VALUES (?,?,?,?)').bind(createHash('sha256').update(guest).digest('hex'),99,'Visitor',Math.floor(Date.now()/1000)+90).run()
  const pass=async(bearer,room='')=>(await mf.dispatchFetch(origin+'/v1/rooms',{method:'POST',headers:{...headers,Authorization:'Bearer '+bearer},body:JSON.stringify({room})})).json()
  const connect=(ticket,source='http://tauri.localhost')=>mf.dispatchFetch(origin+'/v1/listen',{headers:{Origin:source,Upgrade:'websocket','Sec-WebSocket-Protocol':'aoi43, '+ticket}})
  const host=await pass(token)
  assert.ok(host.room)
  assert.equal((await connect(host.ticket,'https://example.com')).status,403)
  const client=async ticket=>{
   const res=await connect(ticket)
   assert.equal(res.status,101,'WebSocket upgrade')
   const s=res.webSocket,events=[]
   s.addEventListener('message',e=>events.push(JSON.parse(e.data)));s.accept()
   const until=async predicate=>{
    for(let i=0;i<100;i++){
     const ix=events.findIndex(predicate)
     if(ix>=0)return events.splice(ix,1)[0]
     await new Promise(resolve=>setTimeout(resolve,10))
    }
    throw Error('missing event '+predicate+' '+JSON.stringify(events))
   }
   return {s,events,until,send:m=>s.send(JSON.stringify(m))}
  }
  const a=await client(host.ticket)
  assert.equal((await connect(host.ticket)).status,401)
  assert.equal((await a.until(m=>m.type==='members')).host,id)
  const b=await client((await pass(guest,host.room)).ticket)
  assert.equal((await b.until(m=>m.type==='members')).members.length,2)
  const track={id:1234,key:'s1234'}
  const change={type:'state',track,next:[track],at:3.5,fx:'2',playing:true}
  b.send(change);a.send({...change,private:'strip'})
  assert.deepEqual(await b.until(m=>m.type==='state'),change)
  b.send({type:'add',track})
  assert.deepEqual((await a.until(m=>m.type==='add')).track,track)
  assert.ok(!a.events.some(m=>m.type==='state'))
  a.send({type:'pass',uid:99})
  await b.until(m=>m.type==='members'&&m.host===99)
  b.send({...change,playing:false,at:11})
  assert.equal((await a.until(m=>m.type==='state'&&!m.playing)).at,11)
  b.s.close(1000)
  await a.until(m=>m.type==='members'&&m.host===id&&m.members.length===1)
  a.s.close(1000)
 }finally{await mf.dispose()}
})

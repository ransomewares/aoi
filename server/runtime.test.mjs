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
  modules:['worker','insights','admin','dashboard'].map(name=>({type:'ESModule',path:fileURLToPath(new URL('./'+name+'.mjs',import.meta.url))})),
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
 }finally{await mf.dispose()}
})

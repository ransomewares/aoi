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
 const mf=new Miniflare(convertV4MiniflareOptions({
  modules:true,scriptPath:fileURLToPath(new URL('./worker.mjs',import.meta.url)),
  compatibilityDate:config.compatibility_date,cf:false,host:'127.0.0.1',
  bindings:{OSU_CLIENT_ID:'42',OSU_CLIENT_SECRET:'fixture'},d1Databases:['DB'],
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
   return Response.json({id:42,username:'test'})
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
 }finally{await mf.dispose()}
})

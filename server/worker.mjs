// aoi — osu! authorization gateway. Never forward provider access tokens to the player.
import {dayAt,validReport,record,snapshot} from './insights.mjs'
import {adminPage} from './admin.mjs'
import {sharePage} from './shared.mjs'
export {ListeningRoom} from './rooms.mjs'
const enc = new TextEncoder()
const hex = b => Array.from(new Uint8Array(b), v => v.toString(16).padStart(2,'0')).join('')
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)))
const digest = async s => hex(await crypto.subtle.digest('SHA-256',enc.encode(s)))
const tokenPattern = /^[a-f0-9]{64}$/
const now = () => Math.floor(Date.now()/1000)
const maxBytes = 196608
const base = {
  'Access-Control-Allow-Origin':'http://tauri.localhost',
  'Access-Control-Allow-Methods':'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers':'Authorization, Content-Type, If-Match',
  'Access-Control-Max-Age':'3600',
  'Cache-Control':'no-store','Referrer-Policy':'no-referrer',
  'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY',
  'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
}
const json = (body,status=200) => Response.json(body,{status,headers:base})
const fail = (status, error) => json({error},status)
function renderPage(en,text,code='',status=200,note='',legacy=false){
  const hint=en?'Enter this code only in your aoi player within 3 minutes. Don’t share it with anyone.':'Введи код только в своём плеере aoi в течение 3 минут. Никому его не отправляй.'
  const update=legacy&&code?'<aside><p>'+(en?'Finish signing in first. Then update aoi to get new release alerts in the player.':'Сначала заверши вход. Затем обнови aoi, чтобы узнавать о новых версиях прямо в плеере.')+'</p><a href="https://github.com/ransomewares/aoi/releases/latest" rel="noopener noreferrer" target="_blank">'+(en?'Update aoi':'Обновить aoi')+' ↗</a></aside>':''
  return new Response(`<!doctype html><html lang="${en?'en':'ru'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>aoi · osu!</title><style>body{background:#101014;color:#f5f4fb;font:17px/1.6 system-ui;margin:0;display:grid;place-items:center;min-height:100vh}
  main{text-align:center;width:min(440px,83vw)}b{font-size:30px;color:#ff88ac;letter-spacing:-1px}h1{font-size:26px;line-height:1.3}
  p{color:#aaaab7;font-size:15px}strong{padding:10px 24px 12px;display:inline-block;font:600 36px/1.6 ui-monospace,monospace;letter-spacing:.13em;background:#25242b;border-radius:20px;user-select:all}</style>
  <style>aside{margin:28px 0;padding:16px 0;border-top:1px solid #ffffff16}aside p{font-size:14px}a{display:inline-block;padding:8px 18px;font-size:14px;font-weight:650;text-decoration:none;color:#ff9ebe;background:#ff76a415;border-radius:22px;border:1px solid #ff88ac55;box-shadow:0 0 16px #ff76a429}a:hover,a:focus-visible{background:#ff9ebe;color:#1e111a}</style>
  <main><b>aoi</b><h1>${text}</h1>${code?'<strong>'+code+'</strong><p>'+hint+'</p>':''}${note?'<p>'+note+'</p>':''}${update}</main></html>`,{status,headers:{...base,'Content-Type':'text/html; charset=utf-8','Content-Language':en?'en':'ru'}})
}
const stmt=(db,query,...args)=>db.prepare(query).bind(...args)
async function body(req,limit=2048){
  if(!req.headers.get('Content-Type')?.startsWith('application/json') || Number(req.headers.get('Content-Length'))>limit)return null
  const reader=req.body?.getReader()
  if(!reader)return null
  const decoder=new TextDecoder()
  let s='',size=0
  while(true){
    const part=await reader.read()
    if(part.done)break
    size+=part.value.byteLength
    if(size>limit){await reader.cancel();return null}
    s+=decoder.decode(part.value,{stream:true})
  }
  try{return JSON.parse(s+decoder.decode())}catch{return null}
}
function valid(p){
  const key=k=>typeof k==='string'&&/^[smh][0-9a-f]{1,64}$/.test(k)
  const list=a=>Array.isArray(a)&&a.length<=15000&&a.every(key)
  return p && Object.keys(p).every(k=>['likes','books','theme','shape','moments'].includes(k))
    && (p.moments===undefined||(Array.isArray(p.moments)&&p.moments.length<=600
      && p.moments.every(m=>m&&Object.keys(m).every(k=>['id','key','ms','name','first'].includes(k))
        &&typeof m.id==='string'&&/^[a-f0-9-]{36}$/.test(m.id)&&key(m.key)&&Number.isSafeInteger(m.ms)&&m.ms>=0&&m.ms<=86400000
        &&typeof m.name==='string'&&m.name.length<=60&&typeof m.first==='boolean')
      && new Set(p.moments.map(m=>m.id)).size===p.moments.length))
    && list(p.likes) && Array.isArray(p.books)&&p.books.length<=200
    && p.books.every(b=>b&&Object.keys(b).every(k=>['id','name','keys'].includes(k))
       && typeof b.id==='string' && /^[a-z0-9-]{8,48}$/.test(b.id) && typeof b.name==='string' && b.name.length<=180 && list(b.keys))
    && new Set(p.books.map(b=>b.id)).size===p.books.length
    && [p.theme,p.shape].every(k=>typeof k==='string'&&/^[a-zA-Z0-9_-]{1,24}$/.test(k))
}
class ProviderError extends Error {
  constructor(status,delay=0){super('osu!');this.status=status;this.delay=delay}
}
async function provider(path,opts){
  // The pinned Workers runtime rejects redirect:'error' before making a request.
  // Never follow a redirect with app credentials or a user's bearer token.
  const r=await fetch('https://osu.ppy.sh/'+path,{...opts,headers:{Accept:'application/json','User-Agent':'aoi/4.3 (https://github.com/ransomewares/aoi)',...opts.headers},redirect:'manual',signal:AbortSignal.timeout(10000)})
  if(!r.ok)throw new ProviderError(r.status,Number(r.headers.get('Retry-After')))
  return await r.json()
}
// Only the application token is cached. Queries stay out of request URLs and D1.
let catalogToken,grant,retryAt=0
async function catalogAccess(clientId,clientSecret){
  if(catalogToken&&catalogToken.until>now())return catalogToken
  if(retryAt>now())throw new ProviderError(429)
  if(!grant)grant=requestGrant(clientId,clientSecret).catch(e=>{
    if(e.status===429)retryAt=now()+Math.max(60,e.delay||0)
    throw e
  }).finally(()=>{grant=null})
  return grant
}
async function requestGrant(clientId,clientSecret){
  const body=new URLSearchParams({client_id:clientId,client_secret:clientSecret,grant_type:'client_credentials',scope:'public'})
  const auth=await provider('oauth/token',{method:'POST',body,headers:{'Content-Type':'application/x-www-form-urlencoded'}})
  if(!auth.access_token)throw new ProviderError(503)
  return catalogToken={value:auth.access_token,until:now()+Math.max(0,Number(auth.expires_in||600)-90)}
}
async function catalog(req,clientId,clientSecret){
  if(!(Number(req.headers.get('Content-Length'))>0&&Number(req.headers.get('Content-Length'))<=640))return fail(400,'size')
  const q=(await req.text()).trim()
  if(q.length<2||q.length>120||!/[\p{L}\p{N}]/u.test(q)||/[\x00-\x1f\\]|:\/\//.test(q))return fail(400,'query')
  for(let n=0;n<2;n++){
    let token
    try{token=await catalogAccess(clientId,clientSecret)}
    catch(e){return e.status===429?fail(429,'retry'):fail(503,'unavailable')}
    try{
      const params=new URLSearchParams({q,s:'any',sort:'relevance_desc',nsfw:'false'})
      const data=await provider('api/v2/beatmapsets/search?'+params,{headers:{Authorization:'Bearer '+token.value}})
      const maps=data.beatmapsets.filter(m=>Number.isSafeInteger(m.id)&&m.id>0&&!m.nsfw&&m.title&&m.artist)
        .slice(0,30).map(({id,title,artist,creator})=>({id,title,artist,creator}))
      return json({maps})
    }catch(error){
      if(error.status===429)return fail(429,'retry')
      if(error.status!==401)return fail(503,'unavailable')
      if(catalogToken===token)catalogToken=null
    }
  }
  return fail(503,'unavailable')
}
async function route(req,env){
  const url=new URL(req.url),path=url.pathname,method=req.method,db=env.DB
  const callback=url.origin+'/oauth/callback'
  const en=path==='/oauth/callback'?/(?:^|;\s*)__Host-aoi-lang=en(?:;|$)/.test(req.headers.get('Cookie')||''):url.searchParams.get('lang')==='en'
  const page=(ru,english,...args)=>renderPage(en,en?english:ru,...args)
  if(method==='OPTIONS')return new Response(null,{status:204,headers:base})
  const clientId=String(env.OSU_CLIENT_ID??'').trim()
  const clientSecret=String(env.OSU_CLIENT_SECRET??'').trim()
  const clientIdReady=/^[1-9]\d*$/.test(clientId)
  const clientSecretReady=Boolean(clientSecret)&&! /\s/.test(clientSecret)&&clientSecret!==clientId
  const configured=clientIdReady&&clientSecretReady
  if(path==='/health')return json({app:'aoi',configured,callback,clientIdReady,clientSecretReady})
  if(path==='/'&&method==='GET')return page('Сервис синхронизации aoi','aoi sync service')
  const ip=req.headers.get('CF-Connecting-IP')
  const owner=Number(env.AOI_OWNER_ID)
  const enabled=Number.isSafeInteger(owner)&&owner>0&&configured
  const adminStart=path==='/admin/sign-in'
  const limiter=path.startsWith('/oauth/')||path==='/v1/finish'||adminStart?env.AUTH_LIMIT:env.API_LIMIT
  if(ip&&limiter&&!(await limiter.limit({key:path==='/v1/catalog'?'catalog:'+ip:ip})).success)return fail(429,'retry')
  if(path==='/v1/catalog'&&method==='POST')return configured?catalog(req,clientId,clientSecret):fail(503,'unavailable')
  if(method==='GET'&&path==='/listen')return sharePage(url,en)
  if(method==='GET'&&/^\/song\/[1-9]\d{0,8}$/.test(path)){
    let map
    try{
      if(configured&&!(url.searchParams.get('title')&&url.searchParams.get('artist'))){
        const auth=await catalogAccess(clientId,clientSecret)
        map=await provider('api/v2/beatmapsets/'+path.slice(6),{headers:{Authorization:'Bearer '+auth.value}})
      }
    }catch{/* An unavailable or deleted map can still play locally. */}
    return sharePage(url,en,map)
  }
  if(path==='/v1/usage'&&method==='POST'){
    if(req.headers.get('Origin')!=='http://tauri.localhost')return fail(403,'origin')
    const data=await body(req,256),at=now()
    if(!validReport(data)||data.day!==dayAt(at))return fail(400,'report')
    await record(db,await digest('aoi-usage-v1/'+data.id),data,at)
    return new Response(null,{status:204,headers:base})
  }
  const adminCookie='__Host-aoi-owner'
  const ownerFlags='; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='
  const adminRedirect=(key,ttl)=>new Response(null,{status:303,headers:{...base,Location:'/admin',
    'Set-Cookie':adminCookie+'='+key+ownerFlags+ttl}})
  if(path==='/admin'||path.startsWith('/admin/')){
    if(!enabled)return fail(404,'route')
    if(path==='/admin/'&&method==='GET')return new Response(null,{status:302,headers:{...base,Location:'/admin'}})
    if(!adminStart){
      const key=req.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-aoi-owner=([a-f0-9]{64})(?:;|$)/)?.[1]
      const hash=key&&await digest('owner/'+key)
      const authenticated=hash&&await stmt(db,'SELECT 1 FROM admin_sessions WHERE hash=? AND owner=? AND expires>?',hash,owner,now()).first()
      if(path==='/admin'&&method==='GET')return adminPage(authenticated?'dashboard':'welcome',random())
      if(!authenticated)return fail(401,'unauthorized')
      if(path==='/admin/logout'&&method==='POST'){
        if(req.headers.get('Origin')!==url.origin)return fail(403,'origin')
        await stmt(db,'DELETE FROM admin_sessions WHERE hash=?',hash).run()
        return adminRedirect('',0)
      }
      if(path==='/admin/data'&&method==='GET'){
        if(req.headers.get('X-Aoi-Dashboard')!=='1')return fail(403,'origin')
        return Response.json(await snapshot(db,now(),url.searchParams.get('live')==='1'),{
          headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}})
      }
      return fail(404,'route')
    }
  }
  if((path==='/oauth/start'||adminStart)&&method==='GET'){
    if(!configured)return page('Вход ещё не настроен владельцем aoi','Sign-in is not configured for aoi yet','',503)
    // A desktop challenge is strictly hexadecimal. The owner flow is issued only here.
    const challenge=adminStart?'owner:'+random():url.searchParams.get('challenge')
    if(!adminStart&&!tokenPattern.test(challenge))return fail(400,'challenge')
    const state=random(),nonce=random()
    await stmt(db,'INSERT INTO login(state,challenge,expires) VALUES (?,?,?)',await digest(state+nonce),challenge,now()+600).run()
    const q=new URLSearchParams({client_id:clientId,redirect_uri:callback,response_type:'code',scope:'identify',state})
    const headers=new Headers({...base,Location:'https://osu.ppy.sh/oauth/authorize?'+q})
    const flags='; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=600'
    headers.append('Set-Cookie','__Host-aoi='+nonce+flags)
    headers.append('Set-Cookie','__Host-aoi-lang='+(en?'en':'ru')+flags)
    headers.append('Set-Cookie','__Host-aoi-legacy='+(url.searchParams.get('updates')==='1'?'0':'1')+flags)
    return new Response(null,{status:302,headers})
  }
  if(path==='/oauth/callback'&&method==='GET'){
    const state=url.searchParams.get('state')
    const nonce=req.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-aoi=([0-9a-f]{64})(?:;|$)/)?.[1]
    if(!nonce||!tokenPattern.test(state))return page('Начни вход из приложения aoi','Start sign-in from the aoi player','',400)
    // Claim this state once before contacting the provider. A copied URL cannot sign in.
    const row=await stmt(db,'UPDATE login SET proof=? WHERE state=? AND expires>? AND proof IS NULL RETURNING challenge', 'pending',await digest(state+nonce),now()).first()
    if(!row)return page('Ссылка устарела. Начни вход заново.','This link has expired. Start sign-in again.','',400)
    const ownerLogin=row.challenge.startsWith('owner:')
    if(ownerLogin)await stmt(db,'DELETE FROM login WHERE challenge=?',row.challenge).run()
    const code=url.searchParams.get('code')
    if(ownerLogin&&!code)return adminPage('cancelled',random())
    if(!code)return page('Вход отменён. Можно закрыть вкладку.','Sign-in cancelled. You can close this tab.')
    let stage=en?'Code exchange':'Обмен кода'
    try{
      const payload=new URLSearchParams({client_id:clientId,client_secret:clientSecret,grant_type:'authorization_code',code,redirect_uri:callback})
      const auth=await provider('oauth/token',{method:'POST',body:payload,headers:{'Content-Type':'application/x-www-form-urlencoded'}})
      if(!auth.access_token)throw Error('missing token')
      stage=en?'Loading your osu! profile':'Загрузка профиля osu!'
      const me=await provider('api/v2/me',{headers:{Authorization:'Bearer '+auth.access_token}})
      if(!Number.isSafeInteger(me.id)||me.id<=0||typeof me.username!=='string')throw Error('identity')
      if(ownerLogin){
        if(!enabled||me.id!==owner)return adminPage('denied',random())
        const key=random(),lifetime=4*3600
        await stmt(db,'INSERT INTO admin_sessions(hash,owner,expires) VALUES (?,?,?)',await digest('owner/'+key),owner,now()+lifetime).run()
        return adminRedirect(key,lifetime)
      }
      stage=en?'Saving the aoi code':'Сохранение кода aoi'
      const pin=String(crypto.getRandomValues(new Uint32Array(1))[0]%100000000).padStart(8,'0')
      await stmt(db,'UPDATE login SET proof=?,uid=?,name=?,expires=? WHERE challenge=?',await digest(row.challenge+pin),me.id,me.username.slice(0,64),now()+180,row.challenge).run()
      const legacy=/(?:^|;\s*)__Host-aoi-legacy=1(?:;|$)/.test(req.headers.get('Cookie')||'')
      return page('Подтверди вход в плеере','Confirm sign-in in aoi',pin,200,'',legacy)
    }catch(error){
      if(ownerLogin)return adminPage('error',random())
      const status=error instanceof ProviderError?error.status:0
      const reason=status?' · HTTP '+status:error?.name==='TimeoutError'?(en?' · timed out':' · время ожидания истекло'):''
      const retry=en?(status===429?'Wait a minute and sign in again from the player.':'Restart sign-in from the player.'):
        (status===429?'Подожди минуту и начни вход заново из плеера.':'Начни вход заново из плеера.')
      return page('Не удалось завершить вход','Couldn’t sign in','',502,stage+reason+'. '+retry)
    }
  }
  if(path==='/v1/finish'&&method==='POST'){
    const data=await body(req)
    if(!tokenPattern.test(data?.verifier)||!/^\d{8}$/.test(data?.pin))return fail(400,'code')
    const challenge=await digest(data.verifier)
    const user=await stmt(db,'DELETE FROM login WHERE challenge=? AND proof=? AND expires>? AND tries<5 RETURNING uid,name',challenge,await digest(challenge+data.pin),now()).first()
    if(!user){
      await stmt(db,'UPDATE login SET tries=tries+1 WHERE challenge=? AND tries<5',challenge).run()
      return fail(401,'code')
    }
    const token=random()
    await stmt(db,'INSERT INTO sessions(hash,uid,name,expires) VALUES (?,?,?,?)',await digest(token),user.uid,user.name,now()+30*86400).run()
    return json({id:user.uid,name:user.name,token})
  }
  if(path==='/v1/listen'&&method==='GET'){
    if(req.headers.get('Origin')!=='http://tauri.localhost'||req.headers.get('Upgrade')?.toLowerCase()!=='websocket')return fail(403,'origin')
    const ticket=req.headers.get('Sec-WebSocket-Protocol')?.match(/^aoi43,\s*([a-f0-9]{64})$/)?.[1]
    if(!ticket)return fail(401,'ticket')
    const pass=await stmt(db,'DELETE FROM room_tickets WHERE hash=? AND expires>? RETURNING room,session,hosting',await digest(ticket),now()).first()
    if(!pass)return fail(401,'ticket')
    const member=await stmt(db,'SELECT uid,name FROM sessions WHERE hash=? AND expires>?',pass.session,now()).first()
    if(!member)return fail(401,'session')
    const stub=env.ROOMS.get(env.ROOMS.idFromName(pass.room))
    const addr='https://room/'+(pass.hosting?'create':'join')+'?'+new URLSearchParams(member)
    return stub.fetch(addr,{headers:{Upgrade:'websocket','Sec-WebSocket-Protocol':'aoi43'}})
  }
  const token=req.headers.get('Authorization')?.match(/^Bearer ([0-9a-f]{64})$/)?.[1]
  if(!token)return fail(401,'session')
  const hash=await digest(token)
  const user=await stmt(db,'SELECT uid,name FROM sessions WHERE hash=? AND expires>?',hash,now()).first()
  if(!user)return fail(401,'session')
  if(path==='/v1/rooms'&&method==='POST'){
    const data=await body(req,256)
    if(typeof data?.room!=='string'||(data.room&&!tokenPattern.test(data.room)))return fail(400,'room')
    const room=data.room||random(),ticket=random()
    await stmt(db,'INSERT INTO room_tickets(hash,room,session,hosting,expires) VALUES (?,?,?,?,?)',await digest(ticket),await digest(room),hash,data.room?0:1,now()+30).run()
    return json({room,ticket})
  }
  if(path==='/v1/logout'&&method==='POST'){
    await stmt(db,'DELETE FROM sessions WHERE hash=?',hash).run()
    return json({ok:true})
  }
  if(path!=='/v1/profile')return fail(404,'route')
  if(method==='DELETE'){
    await db.batch([stmt(db,'DELETE FROM profiles WHERE uid=?',user.uid),stmt(db,'DELETE FROM sessions WHERE uid=?',user.uid)])
    return json({ok:true})
  }
  if(method==='GET'){
    const row=await stmt(db,'SELECT revision,payload FROM profiles WHERE uid=?',user.uid).first()
    const profile=row?JSON.parse(row.payload):null
    if(profile&&url.searchParams.get('edition')!=='43')delete profile.moments
    return json({id:user.uid,name:user.name,revision:row?.revision||0,profile})
  }
  if(method==='PUT'){
    const rev=Number(req.headers.get('If-Match')??-1)
    if(!Number.isSafeInteger(rev)||rev<0)return fail(400,'revision')
    const p=await body(req,maxBytes)
    if(!valid(p))return fail(422,'profile')
    if(rev&&!p.moments){
      const old=await stmt(db,'SELECT payload FROM profiles WHERE uid=? AND revision=?',user.uid,rev).first()
      if(old)p.moments=JSON.parse(old.payload).moments
    }
    const data=JSON.stringify(p)
    if(enc.encode(data).length>maxBytes)return fail(413,'size')
    const result=rev===0?
      await stmt(db,'INSERT OR IGNORE INTO profiles(uid,revision,payload) VALUES (?,1,?)',user.uid,data).run():
      await stmt(db,'UPDATE profiles SET payload=?,revision=revision+1 WHERE uid=? AND revision=?',data,user.uid,rev).run()
    if(result.meta.changes!==1)return fail(409,'conflict')
    return json({revision:rev+1})
  }
  return fail(405,'method')
}
export default {
  async fetch(req,env){try{return await route(req,env)}catch{return fail(503,'unavailable')}},
  async scheduled(_event,env){
    const db=env.DB
    await db.batch([...['login','sessions','admin_sessions','room_tickets'].map(t=>stmt(db,'DELETE FROM '+t+' WHERE expires<=?',now())),
      stmt(db,'DELETE FROM usage_daily WHERE day<?',dayAt(now())-89)])
  }
}

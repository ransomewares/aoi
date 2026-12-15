import assert from 'node:assert/strict'
import worker from './worker.mjs'
let grants=0,searches=0
const env={OSU_CLIENT_ID:'21',OSU_CLIENT_SECRET:'fixture'}
const ask=q=>worker.fetch(new Request('https://example.invalid/v1/catalog',{method:'POST',headers:{'Content-Length':String(Buffer.byteLength(q))},body:q}),env)
globalThis.fetch=async (address,request)=>{
 assert.equal(request.redirect,'manual')
 if(address==='https://osu.ppy.sh/oauth/token'){
  assert.equal(request.body.get('grant_type'),'client_credentials')
  assert.equal(request.body.get('scope'),'public')
  return Response.json({access_token:'local-'+(++grants),expires_in:3600})
 }
 assert.equal(request.headers.Authorization,'Bearer local-'+grants)
 const u=new URL(address)
 assert.equal(u.pathname,'/api/v2/beatmapsets/search')
 assert.equal(u.searchParams.get('q'),'アオイ & cake')
 assert.equal(u.searchParams.get('s'),'any')
 if(++searches===2)return new Response('',{status:401})
 return Response.json({beatmapsets:[{id:11,title:'t',artist:'a',creator:'c',token:'hidden'},{id:12,artist:'x',title:'y',nsfw:true}]})
}
for(const q of ['',' ','a','x'.repeat(121),'https://example.invalid','C:\\user'])assert.equal((await ask(q)).status,400)
for(let i=0;i<3;i++)assert.deepEqual(await (await ask('アオイ & cake')).json(),{maps:[{id:11,title:'t',artist:'a',creator:'c'}]})
assert.equal(grants,2)
assert.equal(searches,4)
console.log('Catalog request bounds, token renewal, filtering and response fields OK')

import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,unlinkSync,rmdirSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {deploymentOrigin,ownerBinding,readAddress,numericId,missingFields} from './setup-helpers.mjs'

const origin='https://aoi-sync.example.workers.dev'
test('Reject empty and malformed IDs before calling Wrangler',()=>{
 for(const raw of ['','\n','0','012','-1','4.2','abc','123 45'])assert.equal(numericId(raw),null)
 assert.equal(numericId(' 42\r\n'),'42')
})

test('Resume without overwriting fields already set on this server',()=>{
 const ready={app:'aoi',callback:origin+'/oauth/callback',clientIdReady:true,clientSecretReady:true,configured:true}
 assert.deepEqual(missingFields(ready,origin),[])
 const partial={...ready,configured:false}
 assert.deepEqual(missingFields({...partial,clientIdReady:false},origin),['OSU_CLIENT_ID'])
 assert.deepEqual(missingFields({...partial,clientSecretReady:false},origin),['OSU_CLIENT_SECRET'])
 assert.deepEqual(missingFields({...partial,clientIdReady:false,clientSecretReady:false},origin),['OSU_CLIENT_ID','OSU_CLIENT_SECRET'])
 assert.equal(missingFields(partial,origin),null)
 assert.equal(missingFields({...ready,callback:'https://example.com/oauth/callback'},origin),null)
 assert.equal(missingFields({...ready,clientIdReady:undefined},origin),null)
})

const report=(targets,worker_name='aoi-sync')=>[
 JSON.stringify({type:'wrangler-session'}),
 JSON.stringify({type:'deploy',version:1,worker_name,targets})
].join('\r\n')+'\r\n'

test('Extract the public Worker URL from structured Wrangler output',()=>{
 assert.equal(deploymentOrigin(report([origin,'schedule: 17 4 * * *'])),origin)
 assert.equal(deploymentOrigin(report(['aoi-sync.example.workers.dev'])),origin)
 assert.equal(deploymentOrigin(report([origin],'unrelated-worker')),null)
 for(const address of ['http://aoi-sync.example.workers.dev',origin+'.example.org',origin+'/extra','schedule: 17 4 * * *']){
  assert.equal(deploymentOrigin(report([address])),null)
 }
})

test('Resume only from an actual D1 binding and a matching callback',()=>{
 const folder=mkdtempSync(join(tmpdir(),'aoi-owner-'))
 const path=join(folder,'test.txt')
 try{
  assert.equal(ownerBinding(path),null)
  assert.throws(()=>ownerBinding(new URL('./wrangler.jsonc',import.meta.url)))
  const id='12345678-1234-1234-1234-123456789abc'
  writeFileSync(path,JSON.stringify({name:'aoi-sync',d1_databases:[{binding:'DB',database_name:'aoi-profiles',database_id:id}]}))
  assert.equal(ownerBinding(path),id)
  writeFileSync(path,origin+'\r\n'+origin+'/oauth/callback\r\n')
  assert.equal(readAddress(path),origin)
  writeFileSync(path,origin+'\nhttps://invalid.example/oauth/callback')
  assert.throws(()=>readAddress(path))
 }finally{unlinkSync(path);rmdirSync(folder)}
})

import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,unlinkSync,rmdirSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {deploymentOrigin,ownerBinding,readAddress} from './setup-helpers.mjs'

const origin='https://aoi-sync.example.workers.dev'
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

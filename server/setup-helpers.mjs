import {readFileSync,existsSync} from 'node:fs'

export function numericId(input){
 const id=input.trim()
 return /^[1-9]\d*$/.test(id)?id:null
}

export function missingFields(health,origin){
 if(health?.app!=='aoi'||health.callback!==origin+'/oauth/callback'||
    typeof health.clientIdReady!=='boolean'||typeof health.clientSecretReady!=='boolean'||
    health.configured!==(health.clientIdReady&&health.clientSecretReady))return null
 return [!health.clientIdReady&&'OSU_CLIENT_ID',!health.clientSecretReady&&'OSU_CLIENT_SECRET'].filter(Boolean)
}

export function ownerBinding(path){
 if(!existsSync(path))return null
 const config=JSON.parse(readFileSync(path,'utf8'))
 const binding=config.d1_databases?.find(b=>b.binding==='DB')
 if(config.name!=='aoi-sync'||binding?.database_name!=='aoi-profiles'||
    !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(binding?.database_id)||
    binding.database_id==='00000000-0000-0000-0000-000000000000'){
  throw Error('Проверь привязку DB в wrangler.owner.jsonc. Публикация остановлена.')
 }
 return binding.database_id
}

export function deploymentOrigin(report){
 // Wrangler writes one JSON record per line, independently of the interactive console.
 const entries=report.split(/\r?\n/).filter(s=>s.trim()).map(s=>JSON.parse(s))
 const item=entries.findLast(e=>e.type==='deploy'&&e.worker_name==='aoi-sync')
 for(const target of item?.targets??[]){
  if(typeof target!=='string')continue
  const found=target.trim().match(/^(?:https:\/\/)?(aoi-sync\.[a-z0-9-]+\.workers\.dev)\/?$/i)
  if(found)return 'https://'+found[1].toLowerCase()
 }
 return null
}

export function readAddress(file){
 const [origin,callback]=readFileSync(file,'utf8').trim().split(/\r?\n/)
 if(!/^https:\/\/aoi-sync\.[a-z0-9-]+\.workers\.dev$/.test(origin)||callback!==origin+'/oauth/callback'){
  throw Error('Не удалось проверить адрес сервера. Выполни публикацию через Setup.cmd.')
 }
 return origin
}

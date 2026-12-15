// Run interactively from the owner's computer. Only Wrangler prompts for OAuth credentials.
import {spawnSync} from 'node:child_process'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {createInterface} from 'node:readline/promises'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const dbName='aoi-profiles', cfg='wrangler.owner.jsonc'
function wrangler(args,capture=false){
 const r=spawnSync(process.execPath,['node_modules/wrangler/bin/wrangler.js',...args],{env:{...process.env,WRANGLER_SEND_METRICS:'false',WRANGLER_HIDE_BANNER:'true',NO_COLOR:'1'},encoding:'utf8',stdio:capture?['inherit','pipe','inherit']:'inherit'})
 if(r.status!==0)throw Error('Wrangler не завершил команду '+args[0]+'. Проверь сообщение выше и повтори запуск.')
 return r.stdout
}
async function yes(prompt){
 const ui=createInterface({input:process.stdin,output:process.stdout})
 try{return (await ui.question(prompt+' [y/N] ')).trim().toLowerCase()==='y'}finally{ui.close()}
}
async function publish(){
 if(!await yes('Опубликовать Worker aoi-sync и базу aoi-profiles в твоём аккаунте Cloudflare? При повторном запуске код сервера будет обновлён.'))return
 wrangler(['login'])
 const conf=JSON.parse(readFileSync('wrangler.jsonc','utf8'))
 const list=()=>JSON.parse(wrangler(['d1','list','--json'],true)).find(v=>v.name===dbName)
 let db=list()
 if(!db){
  wrangler(['d1','create',dbName,'--no-update-config'])
  db=list()
 }else if(!existsSync(cfg)&&!await yes('В аккаунте уже есть aoi-profiles. Это база твоего проекта aoi?'))return
 if(!db?.uuid)throw Error('База не найдена. Повтори запуск после её создания.')
 conf.d1_databases[0].database_id=db.uuid
 writeFileSync(cfg,JSON.stringify(conf,null,2))
 const config=['--config',cfg]
 wrangler(['d1','execute',dbName,'--remote','--file','schema.sql','--yes',...config])
 const log=wrangler(['deploy',...config],true)
 console.log(log)
 const origin=log.match(/https:\/\/aoi-sync\.[a-z0-9-]+\.workers\.dev/)?.[0]
 if(!origin)throw Error('Включи workers.dev в настройках Cloudflare Workers и запусти настройку ещё раз.')
 console.log('\nОткрой https://osu.ppy.sh/home/account/edit#oauth и зарегистрируй приложение.\n\nИмя приложения    aoi\nCallback URL      '+origin+'/oauth/callback\n')
 writeFileSync('address.txt',origin+'\n'+origin+'/oauth/callback\n')
 if(!await yes('Готово? Дальше Wrangler по очереди запросит Client ID и Client Secret. Не публикуй секрет.'))return
 for(const key of ['OSU_CLIENT_ID','OSU_CLIENT_SECRET']){
  console.log('\nВведи '+key+' в запросе Wrangler.')
  wrangler(['secret','put',key,...config])
 }
 console.log('\nАдрес сервера для настроек плеера\n'+origin)
 let ready=false
 for(let i=0;i<5;i++){
  try{const h=await (await fetch(origin+'/health',{signal:AbortSignal.timeout(6000)})).json();ready=h.configured&&h.callback===origin+'/oauth/callback'&&h.app==='aoi'}catch{}
  if(ready)break
  await new Promise(r=>setTimeout(r,2000))
 }
 if(!ready){console.log('Проверь '+origin+'/health после обновления DNS.');return}
 console.log('Сервер подтвердил наличие ключей. Проверь вход в настройках aoi.')
 if(await yes('Подставить публичный адрес в исходники для следующей сборки плеера?')){
  const path='../web/cloud.js'
  writeFileSync(path,readFileSync(path,'utf8').replace(/const defaultHost='[^']*';/,"const defaultHost='"+origin+"';"))
 }
}
publish().catch(e=>{console.error(e.message);process.exitCode=1})

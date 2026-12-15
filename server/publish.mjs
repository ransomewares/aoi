// Run interactively from the owner's computer. Only Wrangler prompts for OAuth credentials.
import {spawnSync} from 'node:child_process'
import {readFileSync,writeFileSync,existsSync,mkdirSync,unlinkSync} from 'node:fs'
import {resolve} from 'node:path'
import {randomUUID} from 'node:crypto'
import {deploymentOrigin,ownerBinding,readAddress} from './setup-helpers.mjs'
import {fileURLToPath} from 'node:url'
import {createInterface} from 'node:readline/promises'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const dbName='aoi-profiles', cfg='wrangler.owner.jsonc'
const config=['--config',cfg]
function wrangler(args,capture=false,extra={}){
 const r=spawnSync(process.execPath,['node_modules/wrangler/bin/wrangler.js',...args],{env:{...process.env,WRANGLER_SEND_METRICS:'false',WRANGLER_HIDE_BANNER:'true',NO_COLOR:'1',...extra},encoding:'utf8',stdio:capture?['inherit','pipe','inherit']:'inherit'})
 if(r.status!==0){
  if(args[0]==='deploy')throw Error('Публикация не завершена. Если Cloudflare просит workers.dev, зарегистрируй поддомен по ссылке выше. Затем повтори Setup.cmd. База сохранена.')
  throw Error('Wrangler не завершил команду '+args[0]+'. Проверь сообщение выше и повтори запуск.')
 }
 return r.stdout
}
async function yes(prompt){
 const ui=createInterface({input:process.stdin,output:process.stdout})
 try{return (await ui.question(prompt+' [y/N] ')).trim().toLowerCase()==='y'}finally{ui.close()}
}
async function prepare(){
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
 wrangler(['d1','execute',dbName,'--remote','--file','schema.sql','--yes',...config])
 return true
}
function deploy(){
 console.log('\nЕсли Wrangler предложит зарегистрировать workers.dev, нажми Y, введи свободное имя без точек и подтверди его. Поддомен общий для аккаунта Cloudflare.')
 mkdirSync('.wrangler',{recursive:true})
 const report=resolve('.wrangler','aoi-'+randomUUID()+'.jsonl')
 try{
  // Both stdin and stdout must stay attached to the terminal for Wrangler prompts.
  wrangler(['deploy',...config],false,{WRANGLER_OUTPUT_FILE_PATH:report})
  const origin=existsSync(report)?deploymentOrigin(readFileSync(report,'utf8')):null
  if(!origin)throw Error('Wrangler не вернул адрес aoi-sync.workers.dev. Проверь Workers & Pages → aoi-sync → Settings → Domains & Routes.')
  writeFileSync('address.txt',origin+'\n'+origin+'/oauth/callback\n')
  return origin
 }finally{if(existsSync(report))unlinkSync(report)}
}
async function publish(){
 const saved=ownerBinding(cfg)
 let origin
 if(process.argv.includes('--oauth')){
  if(!saved||!existsSync('address.txt'))throw Error('Сначала выполни публикацию через Setup.cmd.')
  origin=readAddress('address.txt')
 }else{
  const resume=saved&&await yes('Найдена база aoi-profiles. Продолжить с публикации Worker aoi-sync без повторного входа и импорта?')
  if(resume){
   const query="SELECT name FROM sqlite_master WHERE type='table' AND name IN ('login','sessions','profiles')"
   const db=JSON.parse(wrangler(['d1','execute',dbName,'--remote','--command',query,'--json',...config],true))
   if(db[0]?.results?.length!==3)throw Error('Схема базы не готова. При следующем запуске выбери N для полной настройки.')
  }else{
   if(!await yes('Опубликовать Worker aoi-sync и базу aoi-profiles в твоём аккаунте Cloudflare? При повторном запуске код сервера будет обновлён.'))return
   if(!await prepare())return
  }
  origin=deploy()
 }
 console.log('\nОткрой https://osu.ppy.sh/home/account/edit#oauth и зарегистрируй приложение.\n\nИмя приложения    aoi\nCallback URL      '+origin+'/oauth/callback\n')
 console.log('Если продолжишь позже, запусти Connect.cmd. Повторно публиковать Worker не нужно.')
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

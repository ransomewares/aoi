// Run on the owner's computer. Only Wrangler handles the client secret.
import {spawnSync} from 'node:child_process'
import {readFileSync,writeFileSync,existsSync,mkdirSync,unlinkSync} from 'node:fs'
import {resolve} from 'node:path'
import {randomUUID} from 'node:crypto'
import {deploymentOrigin,ownerBinding,readAddress,numericId,missingFields} from './setup-helpers.mjs'
import {fileURLToPath} from 'node:url'
import {createInterface} from 'node:readline/promises'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const dbName='aoi-profiles', cfg='wrangler.owner.jsonc'
const config=['--config',cfg]
function wrangler(args,capture=false,extra={},input){
 const stdio=input!==undefined?['pipe','inherit','inherit']:capture?['inherit','pipe','inherit']:'inherit'
 const r=spawnSync(process.execPath,['node_modules/wrangler/bin/wrangler.js',...args],{env:{...process.env,WRANGLER_SEND_METRICS:'false',WRANGLER_HIDE_BANNER:'true',NO_COLOR:'1',...extra},encoding:'utf8',stdio,input})
 if(r.status!==0){
  if(args[0]==='deploy')throw Error('Публикация не завершена. Если Cloudflare просит workers.dev, зарегистрируй поддомен по ссылке выше. Затем повтори Setup.cmd. База сохранена.')
  throw Error('Wrangler не завершил команду '+args[0]+'. Проверь сообщение выше и повтори запуск.')
 }
 return r.stdout
}
async function ask(prompt){
 const ui=createInterface({input:process.stdin,output:process.stdout})
 try{return (await ui.question(prompt)).trim()}finally{ui.close()}
}
async function yes(prompt){
 return (await ask(prompt+' [y/N] ')).toLowerCase()==='y'
}
async function status(origin,waitForKeys=false){
 const until=Date.now()+30000
 do{
  try{
   const response=await fetch(origin+'/health',{redirect:'error',signal:AbortSignal.timeout(6000)})
   const missing=response.ok?missingFields(await response.json(),origin):null
   if(missing&&(!waitForKeys||!missing.length))return missing
  }catch{}
  await new Promise(resolve=>setTimeout(resolve,2000))
 }while(Date.now()<until)
 throw Error('Сервер пока не подтвердил настройки. Проверь '+origin+'/health и повтори Connect.cmd.')
}
async function connect(origin){
 const fields=await status(origin)
 if(!fields.length){
  console.log('Данные приложения уже сохранены. Проверь вход в aoi.')
  return true
 }
 console.log('\nОткрой приложение aoi в https://osu.ppy.sh/home/account/edit#oauth или зарегистрируй его.\n\nИмя приложения    aoi\nCallback URL      '+origin+'/oauth/callback\n')
 console.log('Если продолжишь позже, запусти Connect.cmd.')
 if(!await yes('Заполнить недостающие поля ('+fields.join(', ')+')?'))return false
 if(fields.includes('OSU_CLIENT_ID')){
  let id
  do{
   id=numericId(await ask('ID приложения (только цифры) > '))
   if(!id)console.log('Нужен числовой ID из настроек приложения osu!. Введи его ещё раз.')
  }while(!id)
  wrangler(['secret','put','OSU_CLIENT_ID',...config],false,{},id)
 }
 if(fields.includes('OSU_CLIENT_SECRET')){
  console.log('\nВставь Client Secret в скрытый запрос Wrangler. Нажми Enter один раз.')
  wrangler(['secret','put','OSU_CLIENT_SECRET',...config])
 }
 await status(origin,true)
 console.log('Сервер подтвердил наличие ключей. Проверь вход в настройках aoi.')
 return true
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
  wrangler(['deploy','--keep-vars',...config],false,{WRANGLER_OUTPUT_FILE_PATH:report})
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
   wrangler(['d1','execute',dbName,'--remote','--file','schema.sql','--yes',...config])
  }else{
   if(!await yes('Опубликовать Worker aoi-sync и базу aoi-profiles в твоём аккаунте Cloudflare? При повторном запуске код сервера будет обновлён.'))return
   if(!await prepare())return
  }
  origin=deploy()
 }
 console.log('\nАдрес сервера для настроек плеера\n'+origin)
 if(!await connect(origin))return
 const path='../web/cloud.js'
 const source=readFileSync(path,'utf8')
 if(source.includes("const defaultHost='"+origin+"';"))return
 if(await yes('Подставить публичный адрес в исходники для следующей сборки плеера?')){
  writeFileSync(path,source.replace(/const defaultHost='[^']*';/,"const defaultHost='"+origin+"';"))
 }
}
publish().catch(e=>{console.error(e.message);process.exitCode=1})

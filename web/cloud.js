'use strict';
(()=>{
 const invoke=(operation,value=null)=>window.__TAURI__.core.invoke('account',{operation,value});
 const defaultHost='https://aoi-sync.aoi-music.workers.dev'; // Public Worker origin only.
 const allowed=/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/;
 let user=null,verifier='',loginHost='',revision=0,base=null,changes=0,incoming=false,syncing=false,timer;
 let aliases={},reverse=new Map();
 let lastSync=null,dirty=false,problem=false;
 const out=s=>$('cloudStatus').textContent=localError(s);
 function syncText(){
  if(dirty)return tr('Изменения сохранены на устройстве');
  if(!lastSync)return '';
  return tr('Синхронизировано · ')+lastSync.toLocaleTimeString(uiLocale(),{hour:'2-digit',minute:'2-digit'})
 }
 function counters(){
  $('profileLikes').textContent=fmt(fav.size);
  $('profileLists').textContent=fmt(books.length);
  $('profileTracks').textContent=fmt(rows.filter(t=>t.hasAudio).length)
 }
 function portrait(){
  $('profileQuick').hidden=!user;
  $('profileQuick').title=user?user.name+' · '+tr('Профиль osu!'):tr('Профиль osu!');
  const id=user?.id;
  for(const node of $$('.avatar')){
   if(!Number.isSafeInteger(id)||id<1){
    node.classList.add('guest');node.innerHTML=ico('user');delete node.dataset.uid;continue
   }
   if(node.dataset.uid===String(id))continue;
   node.dataset.uid=String(id);node.classList.remove('guest');
   node.textContent=Array.from(user.name.trim())[0]?.toUpperCase()||'♪';
   const img=new Image();
   img.referrerPolicy='no-referrer';img.alt='';img.decoding='async';img.draggable=false;
   img.onload=()=>{if(node.dataset.uid===String(id))node.replaceChildren(img)};
   img.onerror=()=>{if(node.dataset.uid===String(id))delete node.dataset.uid};
   img.src='https://a.ppy.sh/'+id
  }
 }
 const host=()=>defaultHost||$('cloudHost').value.trim().toLowerCase().replace(/\/+$/,'');
 const hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('');
 function paint(){
  $('signedIn').hidden=$('erase').hidden=!user;$('signedOut').hidden=!!user;
  $('cloudSetup').hidden=!!defaultHost;
  $('cloudLabel').textContent=user?user.name:tr('Войти через osu!');
  $('cloudSub').textContent=user?tr('osu! · Синхронизация профиля'):tr('Избранное, плейлисты и оформление');
  portrait();
  if(user){
   $('accountId').textContent='osu! · #'+user.id;$('accountName').textContent=user.name;
   if(problem)$('cloudSub').textContent=tr('Изменения на устройстве · Проверить связь')
  }
 }
 function hydrate(){
  const state=read('syncState',{});
  base=state.base||null;revision=state.revision||0;aliases=state.aliases||{};
 }
 function remoteKey(k){return k.startsWith('@')?k.slice(1):byKey.get(k)?.syncId||aliases[k]}
 function localKey(id){return reverse.get(id)||'@'+id}
 function mapAll(keys){return [...new Set(keys.map(remoteKey).filter(Boolean))]}
 function pack(){
  return {likes:mapAll([...fav]),books:books.map(b=>({id:b.id||(b.id=crypto.randomUUID()),name:b.name,keys:mapAll(b.keys)})),
   moments:read('moments',[]),theme:store.theme||'rose',shape:store.shape||'wide'}
 }
 function apply(p){
  if(!p)return;
  incoming=true;
  try{
   const unknown=[...fav].filter(k=>!remoteKey(k));
   const active=scope?.id;
   fav=new Set([...unknown,...p.likes.map(localKey)]);
   const old=new Map(books.map(b=>[b.id,b]));
   books=p.books.map(b=>({id:b.id,name:b.name,keys:[...new Set([...b.keys.map(localKey),...(old.get(b.id)?.keys||[]).filter(k=>!remoteKey(k))])]}));
   if(active)scope=books.find(b=>b.id===active)||null;
   const remember={};
   for(const k of [...fav,...books.flatMap(b=>b.keys)]){
    if(!k.startsWith('@')&&remoteKey(k))remember[k]=remoteKey(k)
   }
   aliases=remember;
   write('books',books);write('favs',[...fav]);
   write('moments',p.moments||[]);window.aoiMoments?.refresh();
   store.theme=Object.hasOwn(themes,p.theme)?p.theme:'rose';store.shape=['wide','album','fit','vinyl'].includes(p.shape)?p.shape:'wide';
   write('syncState',{base,revision,aliases});
   themeApply();paintHeart();libraryTitle();if(!loading&&rows.length)filter(true);
  }finally{incoming=false}
 }
 window.aoiLibrary=()=>{
  reverse=new Map(rows.map(t=>[t.syncId,t.key]));
  if(localStorage.aoiActive){hydrate();apply(pack())}
 };
 async function call(origin,path,method='GET',data=null,token='',rev=null){
  if(!allowed.test(origin))throw Error(tr('Проверь адрес сервера aoi.'));
  const headers={};
  if(token)headers.Authorization='Bearer '+token;
  if(rev!==null)headers['If-Match']=String(rev);
  const body=data?JSON.stringify(data):undefined;
  if(body){headers['Content-Type']='application/json';if(new TextEncoder().encode(body).length>196608)throw Error(tr('Профиль больше 192 КБ. Изменения сохранены на устройстве.'))}
  let res;
  try{res=await fetch(origin+path,{method,headers,body,redirect:'error',cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(15000)})}
  catch{throw Error(tr('Нет связи с сервером. Изменения остались на компьютере.'))}
  if(res.status===409)return null;
  if(res.status===401)throw Error(path==='/v1/finish'?tr('Неверный или просроченный код.'):tr('Срок входа истёк. Выйди и войди через osu! заново.'));
  if(!res.ok)throw Error(tr('Сервер не принял запрос (')+res.status+tr('). Данные на устройстве сохранены.'));
  return await res.json()
 }
 const api=(method='GET',data=null,rev=null)=>call(user.server,'/v1/profile?edition=43',method,data,user.token,rev);
 window.aoiRoomTicket=room=>user?.server===defaultHost?call(defaultHost,'/v1/rooms','POST',{room},user.token):null;
 function later(ms=16000){clearTimeout(timer);timer=setTimeout(()=>sync(),ms)}
 window.aoiChanged=()=>{
  if(incoming||!user)return;
  changes++;dirty=true;out(syncText());later();
 };
 async function sync(){
  if(!user||syncing||!rows.length)return;
  syncing=true;clearTimeout(timer);
  $('syncNow').disabled=$('logout').disabled=$('erase').disabled=true;
  try{
   $('syncNow').classList.add('spinning');out(tr('Синхронизация…'));
   for(let i=0;i<3;i++){
    const snapshot=await api();
    if(snapshot.id!==user.id)throw Error(tr('Профиль не совпадает. Войди снова.'));
    const seen=changes;
    const profile=aoiMerge(base,pack(),snapshot.profile);
    const changed=JSON.stringify(profile)!==JSON.stringify(snapshot.profile);
    const ack=changed?await api('PUT',profile,snapshot.revision):snapshot;
    if(!ack)continue;
    revision=ack.revision;
    if(seen!==changes){later(1800);return}
    base=profile;apply(profile);
    dirty=problem=false;lastSync=new Date();
    if(snapshot.name&&snapshot.name!==user.name)user.name=snapshot.name;
    paint();if($('cloud').open)counters();out(syncText());
    return
   }
   out(tr('Профиль меняется на другом устройстве. Повторю позже.'));later(30000)
  }catch(e){problem=true;out(e.message||String(e));$('cloudSub').textContent=tr('Изменения на устройстве · Проверить связь')}
  finally{syncing=false;$('syncNow').classList.remove('spinning');$('syncNow').disabled=$('logout').disabled=$('erase').disabled=false}
 }
 function switchUser(id){
  window.dispatchEvent(new Event('aoi-account-out'));
  if(id)localStorage.aoiActive=id;else delete localStorage.aoiActive;
  window.dispatchEvent(new Event('aoi-account-in'));
  fav=new Set(read('favs',[]));books=read('books',[]);sessions=read('recent',[]);covers=read('art',{});
  scope=null;onlyFav=false;artIndex.clear();$('faves').classList.remove('on');$('all').classList.add('on');
  hydrate();paint();themeApply();paintHeart();libraryTitle();if(!loading&&rows.length)filter();
 }
 async function start(){
  const server=host();if(!allowed.test(server)){out(tr('Укажи полный HTTPS-адрес Worker, опубликованного для aoi.'));return}
  $('loginStart').disabled=true;
  try{
   out(tr('Проверяю сервер…'));
   const health=await call(server,'/health');
   if(health.app!=='aoi'||health.callback!==server+'/oauth/callback')throw Error(tr('Не удалось подтвердить адрес сервера aoi.'));
   if(!health.configured)throw Error(tr('Вход через osu! пока не настроен. Локальная медиатека доступна.'));
   const tmp=hex(crypto.getRandomValues(new Uint8Array(32)));
   const challenge=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(tmp)));
   await invoke('login',{server,challenge,language});loginHost=server;verifier=tmp;
   $('finishForm').hidden=false;$('pin').value='';$('loginStart').textContent=tr('Начать вход заново');
   out(tr('Разреши вход на osu.ppy.sh. Затем введи восемь цифр из браузера.'))
  }catch(e){out(e.message||String(e))}finally{$('loginStart').disabled=false}
 }
 $('finishForm').onsubmit=async e=>{
  e.preventDefault();if(!verifier)return;
  $('acceptPin').disabled=true;
  try{
   const result=await call(loginHost,'/v1/finish','POST',{pin:$('pin').value,verifier});
   if(!Number.isSafeInteger(result.id)||typeof result.name!=='string'||!/^[a-f0-9]{64}$/.test(result.token))throw Error(tr('Некорректный ответ сервера'));
   const account={...result,server:loginHost};
   const guest=$('cloudImport').checked&&!localStorage.aoiActive?pack():null;
   if(guest)write('books',books);
   const id=loginHost.split('/')[2]+'-'+account.id;
   await invoke('remember',account);
   verifier='';$('finishForm').hidden=true;$('pin').value='';
   user=account;localStorage.aoiHost=loginHost;switchUser(id);
   if(guest&&!base)apply(aoiMerge(null,guest,pack().likes.length||books.length||read('moments',[]).length?pack():null));
   await sync()
  }catch(err){out(err.message||String(err))}finally{$('acceptPin').disabled=false}
 };
 async function leave(erase){
  if(syncing||!user)return;
  if(erase&&$('erase').dataset.ask!=='yes'){
    $('erase').dataset.ask='yes';$('erase').textContent=tr('Да, удалить профиль на сервере');out(tr('Все устройства выйдут из aoi. Аккаунт osu! не изменится.'));return
  }
  clearTimeout(timer);
  if(!erase&&dirty)await sync();
  try{
   if(erase)await api('DELETE');else await call(user.server,'/v1/logout','POST',null,user.token)
  }catch(e){if(erase){out(e.message);return}}
  await invoke('forget');
  if(erase)await window.eraseStats?.();
  if(erase)for(const k of perUser)localStorage.removeItem(storageKey(k));
  user=null;dirty=problem=false;lastSync=null;switchUser('');$('loginStart').textContent=tr('Войти через osu!');out(erase?tr('Облачный профиль удалён.'):tr('Ты вышел из профиля. Открыта локальная медиатека.'));
 }
 function openProfile(){
  $('prefs').close();$('erase').dataset.ask='';$('erase').textContent=tr('Удалить облачный профиль');
  if(user){portrait();counters();if(!syncing&&!problem)out(syncText())}
  $('cloud').showModal()
 }
 on('cloudOpen',openProfile);on('profileQuick',openProfile);
 window.addEventListener('aoi-language',()=>{
  paint();
  $('erase').textContent=tr('Удалить облачный профиль');
  $('loginStart').textContent=verifier?tr('Начать вход заново'):tr('Войти через osu!');
  if(verifier)out(tr('Разреши вход на osu.ppy.sh. Затем введи восемь цифр из браузера.'));
  else out(syncing?tr('Синхронизация…'):problem?tr('Изменения на устройстве · Проверить связь'):syncText())
 });
 window.addEventListener('online',portrait);
 on('loginStart',start);on('syncNow',()=>sync());on('logout',()=>leave(false));on('erase',()=>leave(true));
 $('cloudHost').value=defaultHost||localStorage.aoiHost||'';
 hydrate();paint();
 invoke('read').then(value=>{
  if(!value||!allowed.test(value.server))return;
  user=value;
  const id=user.server.split('/')[2]+'-'+user.id;
  if(localStorage.aoiActive!==id)switchUser(id);else paint();
  later(1600)
 }).catch(()=>out(tr('Windows не открыла прошлый сеанс. Войди повторно.')));
 window.addEventListener('online',()=>{if(user)later(1300)});
 window.addEventListener('focus',()=>{if(user&&!syncing&&Date.now()-(window.aoiLastFocus||0)>300000){window.aoiLastFocus=Date.now();later(2000)}});
 window.addEventListener('aoi-ready',()=>{if(user)later(1700)});
})();

'use strict';
(()=>{
 const panel=$('catalog'),cards=$('catalogCards'),status=$('catalogStatus'),toggle=$('onlineSearch');
 const endpoint='https://aoi-sync.aoi-music.workers.dev/v1/catalog';
 const cache=new Map();
 let timer,request,input='',revision=0,blockedUntil=0,knownVersion,installed;
 toggle.checked=read('catalogSearch',true);
 function reset(){
  revision++;clearTimeout(timer);request?.abort();request=null;
  panel.hidden=true;cards.replaceChildren();status.textContent=''
 }
 function card(map){
  const button=el('button','mapResult row'),art=el('span','mapImage');
  const label=el('span','grow'),name=el('strong','el',map.title),credit=el('small','el',map.artist+'  ·  '+map.creator);
  const img=new Image();
  img.loading='lazy';img.decoding='async';img.alt='';img.referrerPolicy='no-referrer';
  img.onerror=()=>img.remove();
  img.src='https://assets.ppy.sh/beatmaps/'+map.id+'/covers/list@2x.jpg';
  art.innerHTML=ico('disc');art.append(img);
  label.append(name,credit);button.append(art,label);
  button.insertAdjacentHTML('beforeend',ico('external'));
  button.title=tr('Открыть на osu!')+' · '+map.artist+' — '+map.title+' · '+map.creator+' · #'+map.id;
  button.onclick=()=>openMap({setId:map.id});
  return button
 }
 function show(maps){
  if(knownVersion!==version){
   installed=new Set(rows.map(t=>t.setId));knownVersion=version
  }
  const seen=new Set();
  for(const map of maps){
   if(!Number.isSafeInteger(map.id)||map.id<1||map.id>4294967295||!map.title||installed.has(map.id)||seen.has(map.id))continue;
   seen.add(map.id);cards.append(card(map));
   if(cards.children.length===8)break
  }
  status.textContent=cards.children.length?'':tr('На osu! больше совпадений нет.')
 }
 function unavailable(){
  status.textContent=tr('Поиск на osu! временно недоступен.');
  const retry=el('button','plain',tr('Повторить поиск'));retry.onclick=window.aoiCatalog;
  const online=el('button','plain',tr('Искать на osu!')+' ↗'),query=input;
  online.onclick=()=>window.__TAURI__.core.invoke('open_search',{query}).catch(()=>notify(tr('Не удалось открыть браузер'),true));
  status.append(retry,online)
 }
 async function search(q,id){
  if(revision!==id)return;
  status.textContent=tr('Поиск на osu!…');
  const hit=cache.get(q);
  if(hit&&Date.now()<hit.expires){show(hit.maps);return}
  if(!navigator.onLine||Date.now()<blockedUntil){unavailable();return}
  const job=request=new AbortController();
  const timeout=setTimeout(()=>job.abort(),8500);
  try{
   const r=await fetch(endpoint,{method:'POST',body:q,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:job.signal});
   if(r.status===429)blockedUntil=Date.now()+60000;
   if(!r.ok)throw Error();
   const {maps}=await r.json();
   if(revision!==id||!Array.isArray(maps))return;
   if(cache.size>=30)cache.delete(cache.keys().next().value);
   cache.set(q,{maps,expires:Date.now()+300000});show(maps)
  }catch{if(revision===id)unavailable()}
  finally{clearTimeout(timeout);if(job===request)request=null}
 }
 // Only typed queries are eligible, never programmatic filters, paths or map URLs.
 window.catalogInput=typed=>{input=typed?$('query').value.trim():''};
 window.aoiCatalog=()=>{
  reset();
  const q=$('query').value.trim();
  if(!toggle.checked||!input||q!==input||scope||onlyFav||shown.length>3||q.length<2||q.length>120||
     !/[\p{L}\p{N}]/u.test(q)||/^(#?\d+)$|[\\@]|:\/\/|osu\.ppy\.sh\/|[a-z0-9]{32}/i.test(q))return;
  $('empty').hidden=true;scrollEl.hidden=false;panel.hidden=false;
  const id=revision;
  timer=setTimeout(()=>search(q,id),cache.has(q)?0:700)
 };
 toggle.onchange=()=>{
  write('catalogSearch',toggle.checked);if(!toggle.checked)cache.clear();filter(true)
 };
 window.addEventListener('aoi-account-out',()=>{cache.clear();input='';reset()})
})();

'use strict';
(()=>{
 const endpoint='https://api.github.com/repos/ransomewares/aoi/releases/latest';
 const current=$('appVersion').textContent.split(' ')[1];
 const badge=$('updateBadge'),check=$('checkUpdate'),dialog=$('updatePrompt');
 const interval=6*60*60*1000,retry=30*60*1000;
 let available='',busy=false,status='',timer=0,clearStatus=0,nextCheck=0;
 const valid=v=>typeof v==='string'&&/^(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})$/.test(v);
 function newer(v){
  if(!valid(v)||!valid(current))return false;
  const a=v.split('.').map(Number),b=current.split('.').map(Number);
  for(let i=0;i<3;i++)if(a[i]!==b[i])return a[i]>b[i];
  return false
 }
 let installed=false;
 window.addEventListener('aoi-edition',e=>{
  if(installed===e.detail)return;
  installed=e.detail;readCache();render();schedule()
 });
 function readCache(){
  available='';nextCheck=0;
  try{
   const saved=JSON.parse(localStorage.aoiRelease||'null');
   if(saved&&!!saved.installed===installed&&valid(saved.version)&&saved.nextCheck>Date.now()&&saved.nextCheck<=Date.now()+interval){
    nextCheck=saved.nextCheck;if(newer(saved.version))available=saved.version
   }
  }catch{}
 }
 function render(){
  if(installed){
   $('releaseDownload').lastChild.textContent=language==='en'?'Download setup':'Скачать установщик';
   dialog.querySelector('p').textContent=language==='en'?'Download the new setup, quit aoi and run it. Your folder, playlists and settings will be preserved.':'Скачай установщик, закрой aoi и запусти обновление. Папка, плейлисты и настройки сохранятся.'
  }else{
   $('releaseDownload').lastChild.textContent=language==='en'?'Download aoi.exe':'Скачать aoi.exe';
   dialog.querySelector('p').textContent=tr('Скачай новую версию с GitHub. Когда закончишь слушать, закрой плеер и замени старый aoi.exe новым. Настройки и плейлисты сохранятся.')
  }
  const label=language==='en'?'Update':'Обновить';
  badge.hidden=!available;
  badge.querySelector('span').textContent=label;
  badge.title=label+' aoi · '+available;
  badge.setAttribute('aria-label',badge.title);
  check.disabled=busy;
  check.textContent=available?label+' · '+available:tr(busy?'Проверяю…':status||'Проверить обновления');
  check.title=tr(status==='Повторить проверку'?'Не удалось проверить обновления. Попробуй позже.':'Проверить обновления');
  if(available)check.title=badge.title;
  $('oldVersion').textContent=current;
  $('newVersion').textContent=available
 }
 function schedule(){
  clearTimeout(timer);
  if(document.hidden)return;
  timer=setTimeout(()=>checkRelease(false),Math.max(3500,Math.min(interval,nextCheck-Date.now())))
 }
 async function checkRelease(manual){
  if(busy||(!manual&&document.hidden))return;
  busy=true;status='';clearTimeout(clearStatus);
  if(manual)render();
  try{
   const response=await fetch(endpoint,{
    credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',
    signal:AbortSignal.timeout(9000)
   });
   if(!response.ok)throw Error('Release unavailable');
   const release=await response.json(),tag=release.tag_name;
   if(release.draft!==false||release.prerelease!==false||typeof tag!=='string'||
      !tag.startsWith('v')||!valid(tag.slice(1))||!Array.isArray(release.assets)||
      !release.assets.some(a=>a.name===(installed?'aoi-setup.exe':'aoi.exe')&&a.state==='uploaded'&&a.size>0))
    throw Error('Incomplete release');
   const version=tag.slice(1);
   available=newer(version)?version:'';
   if(!available&&dialog.open)dialog.close();
   nextCheck=Date.now()+interval;
   try{localStorage.aoiRelease=JSON.stringify({version,nextCheck,installed})}catch{}
   if(manual&&!available)status='Версия актуальна'
  }catch{
   nextCheck=Date.now()+retry;
   if(manual)status='Повторить проверку'
  }finally{
   busy=false;render();schedule();
   if(status)clearStatus=setTimeout(()=>{status='';render()},5000)
  }
  if(manual&&available&&$('prefs').open)show()
 }
 function show(){
  if(!available||dialog.open)return;
  $('updateError').hidden=true;
  dialog.showModal()
 }
 async function open(download){
  if(!available||!dialog.open)return;
  const target=download?$('releaseDownload'):$('releasePage');
  target.disabled=true;
  try{
   await window.__TAURI__.core.invoke('open_update',{download});
   if(download)dialog.close()
  }catch{
   $('updateError').textContent=tr('Не удалось открыть браузер');
   $('updateError').hidden=false
  }finally{target.disabled=false}
 }
 readCache();
 badge.onclick=show;
 check.onclick=()=>available?show():checkRelease(true);
 $('releaseDownload').onclick=()=>open(true);
 $('releasePage').onclick=()=>open(false);
 window.addEventListener('aoi-language',render);
 document.addEventListener('visibilitychange',schedule);
 window.addEventListener('online',()=>{nextCheck=0;schedule()});
 render();schedule()
})();

'use strict';
// Deliberately separate from profile storage, catalog and cloud sync. Only aggregate elapsed time enters here.
(()=>{
 const choice=$('shareUsage'),notice=$('usageNotice'),endpoint='https://aoi-sync.aoi-music.workers.dev/v1/usage';
 const today=()=>Math.floor(Date.now()/86400000);
 const currentVersion=$('appVersion').textContent.split(' ')[1];
 const key='aoiUsageV1',interval=240000;
 let id='',declined=false,heard=0,day=today(),elapsed=0,lastSent=-Infinity,lastState=false,lastSeconds=0;
 let pulse,transition,controller;
 const active=()=>!!(ready&&!player.paused&&!player.ended&&!player.seeking&&player.readyState>=2);
 function restore(){
  try{
   const saved=JSON.parse(localStorage.getItem(key));
   declined=saved===false;
   if(saved?.allow===true&&typeof saved.id==='string'&&/^[a-f0-9]{32}$/.test(saved.id)){
    id=saved.id;
    if(saved.day===day&&Number.isFinite(saved.elapsed)&&saved.elapsed>=0&&saved.elapsed<=86400000)elapsed=saved.elapsed
   }
  }catch{}
 }
 function persist(){
  try{localStorage.setItem(key,JSON.stringify(id?{allow:true,id,day,elapsed}:false));return true}
  catch{return false}
 }
 function rollover(){
  const d=today();
  if(d!==day){day=d;elapsed=0;lastSeconds=0}
 }
 function send(leaving=false){
  if(!id)return;
  rollover();persist();
  if(!navigator.onLine)return;
  const seconds=Math.min(86400,Math.floor(elapsed/1000)),playing=!leaving&&active();
  if(leaving&&!lastState&&lastSeconds===seconds)return;
  clearTimeout(transition);clearTimeout(pulse);
  lastState=playing;lastSent=performance.now();lastSeconds=seconds;
  if(!leaving)pulse=setTimeout(send,interval);
  controller?.abort();
  const request=controller=new AbortController();
  const timeout=setTimeout(()=>request.abort(),9000);
  const body=JSON.stringify({id,version:currentVersion,day,seconds,playing});
  fetch(endpoint,{method:'POST',body,headers:{'Content-Type':'application/json'},keepalive:leaving,
    credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
    signal:request.signal}).catch(()=>{}).finally(()=>clearTimeout(timeout))
 }
 function schedule(){
  if(!id)return;
  clearTimeout(transition);
  if(active()!==lastState||lastSeconds<30&&elapsed>=30000){
   transition=setTimeout(send,Math.max(3000,30000-(performance.now()-lastSent)))
  }
 }
 function choose(allow){
  notice.hidden=true;
  clearTimeout(pulse);clearTimeout(transition);controller?.abort();
  declined=!allow;elapsed=0;heard=0;lastSeconds=0;day=today();
  id=allow?Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join(''):'';
  if(!persist()){
   try{localStorage.removeItem(key)}catch{}
   id='';declined=true;notify(tr('Локальное хранилище заполнено.'),true)
  }
  choice.checked=!!id;
  if(id)send()
 }
 restore();choice.checked=!!id;
 choice.onchange=()=>choose(choice.checked);
 $('usageDecline').onclick=()=>choose(false);
 $('usageAllow').onclick=()=>choose(true);
 window.aoiPlaybackTime=ms=>{
  if(declined||!Number.isFinite(ms)||ms<=0)return;
  if(!id){
   if(heard<30000){heard+=ms;if(heard>=30000)notice.hidden=false}
   return
  }
  rollover();
  const was=elapsed;elapsed=Math.min(86400000,elapsed+ms);
  if(was<30000&&elapsed>=30000)schedule()
 };
 for(const name of ['playing','pause','ended','waiting','error','emptied'])onMedia(name,schedule);
 window.addEventListener('aoi-handoff',schedule);
 window.addEventListener('online',()=>{if(id)send()});
 window.addEventListener('pagehide',()=>send(true));
 if(id)send()
})();

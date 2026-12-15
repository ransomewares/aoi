// Run only with --features qa and an isolated AOI_TEST directory.
(async()=>{
 const log=(data,quit=false)=>window.__TAURI__.core.invoke('message',{msg:{type:'qa',data,quit}});
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const wait=async q=>{for(let i=0;i<920;i++){if(q())return;await sleep(50)}throw Error('Timeout '+q)};
 const check=(v,msg)=>{if(!v)throw Error(msg)};
 let errors=0,loads=0,pauses=0,frames=0,last=0,stall=0;
 const err=e=>{errors++;log(['error',e.message||String(e.reason||e.type)])};
 addEventListener('error',err);addEventListener('unhandledrejection',err);
 player.addEventListener('loadstart',()=>loads++);player.addEventListener('error',err);
 function tick(n){if(last&&saving)stall=Math.max(stall,n-last);last=n;frames++;requestAnimationFrame(tick)}
 function details(t){
  songMenu(t,{clientX:12,clientY:22});
  document.querySelector('[data-act=save]').click();
  check($('downloads').open&&download.track===t,'Wrong export context');
  check($('exportTrack').querySelector('strong').textContent===t.title,'Wrong download title')
 }
 try{
  if(localStorage.aoiActive)throw Error('QA not isolated');
  player.muted=true;
  await wait(()=>current&&version&&!loading);
  const a=rows.find(t=>t.hasAudio&&t.format==='MP3'&&t.pics.length&&t.seconds>140);
  const other=rows.find(t=>t!==a&&t.hasAudio&&t.format==='MP3'&&t.pics.length&&t.seconds>=50&&t.seconds<190);
  const ogg=rows.find(t=>t.hasAudio&&t.format==='OGG'&&t.pics.length&&t.seconds>=90&&t.seconds<300);
  check(a&&other&&ogg,'Missing test audio');
  pick(a,true);await wait(()=>ready&&player.currentTime>.25&&image.naturalWidth);
  await sleep(580);requestAnimationFrame(tick);
  const firstLoads=loads,source=player.currentSrc,initial=player.currentTime;
  const queueKey=up[0]?.key;
  player.addEventListener('pause',()=>pauses++);
  function playingOk(){
   check(current===a&&player.currentSrc===source&&!player.paused&&pauses===0&&queueKey===up[0]?.key&&loads===firstLoads,'Playback changed during export')
  }
  async function finish(label){
   await wait(()=>!saving);playingOk();
   check(!$('notice').classList.contains('bad')&&!$('saveOpen').disabled&&$('task').hidden,label+' failed');
   await log([label,loads-firstLoads,pauses,frames,Math.round(stall),Math.round(1000*(player.currentTime-initial))]);
  }
  details(other);$('mp3').click();await finish('mp3');
  const key='trackSound.'+other.key,prev=store[key],oldRate=store.exportRate;
  const restore=(k,v)=>{if(v==null)localStorage.removeItem(storageKey(k));else store[k]=v};
  const playingSound=JSON.stringify(fx);
  try{
   store[key]=JSON.stringify({...baseSound,mode:'Вручную',speed:126,pitch:1,room:20,echo:7,pan:15,width:115,curve:curves.Бас});
   details(other);$('exportFx').click();
   check($('mixPreset').value==='mine'&&download.mix?.pitch===1&&download.mix.speed===126,'Wrong sound snapshot');
   $('mixRate').value='192';$('mixRate').onchange();
   check(download.mix.bitrate===192&&download.mix.curve[0]===6,'Missing EQ or bitrate');
   $('mp3').click();
   await wait(()=>saving&&parseInt($('job').textContent)>0);
   await finish('mp3+fx');
   check($('feedback').textContent.includes('(aoi FX)'),'Expected a separate MP3');
   store[key]=JSON.stringify({...baseSound,on:false});
   details(ogg);$('exportFx').click();$('mixPreset').value='Slowed + Reverb';$('mixPreset').onchange();
   check(download.mix.room===32&&!download.mix.lock&&download.mix.bitrate===192,'Export preset ignored');
   $('mp3').click();await wait(()=>saving&&!$('cancel').disabled);$('cancel').click();
   await finish('cancel+fx');
   details(other);check(!download.withFx&&!$('mp3').disabled,'Original not restored');
   $('exportFx').click();check($('mp3').disabled,'Empty effects selection');
   $('exportOriginal').click();$('downloads').close();
   check(JSON.stringify(fx)===playingSound,'Changed playback settings')
  }finally{restore(key,prev);restore('exportRate',oldRate)}
  details(other);$('saveBg').click();await finish('background');
  details(ogg);$('mp3').click();
  await wait(()=>saving&&!$('cancel').disabled);
  const job={id:10000000,mode:'mp3',version,items:[[other.id,0]],cover:'square'};
  const refused=await window.__TAURI__.core.invoke('export_files',{job}).then(()=>false,()=>true);
  check(refused,'Second request not refused');
  for(let i=0;i<50;i++){scrollEl.scrollTop=i*rh*35;await sleep(14)}
  await finish('ogg+concurrent');
  details(other);$('banner').click();await wait(()=>$('editor').open&&download?.image?.naturalWidth);
  document.querySelector('[data-size="0,0"]').click();resize(4096,4096);await sleep(240);
  check(canvas.width<=1100&&canvas.height<=820,'Preview is full-sized');
  $('saveBanner').click();await finish('banner4096');
  const batch=rows.filter(t=>t.hasAudio&&t.format==='MP3'&&t.pics.length&&t.seconds<240).slice(0,8);
  const result=await save('both',batch);check(result.done===batch.length*2&&!result.errors,'Batch incomplete');await finish('batch');
  const task=save('mp3',[ogg,other,a]);
  await wait(()=>saving&&!$('cancel').disabled);$('cancel').click();
  const stopped=await task;check(stopped.cancelled,'Cancellation ignored');await finish('cancel');
  const savedVersion=version;version++;
  await save('mp3',[other]);version=savedVersion;
  check(!saving&&$('task').hidden&&!$('saveOpen').disabled,'Stuck on stale index');
  details(other);$('saveBg').click();await finish('retry');
  check(errors===0&&frames>5,'Script, audio or rendering failure');
  details(other);move(1,true);await wait(()=>ready&&!player.paused&&current!==a);
  check(download.track===other,'Target followed playback');$('downloads').close();
  await log(['pass',errors,Math.round(stall),frames],true)
 }catch(e){await log(['failed',String(e),e.stack?.slice(0,200)],true)}
})();

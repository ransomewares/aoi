// Run with --features qa in a separate WebView2 profile and AOI_TEST directory.
(async()=>{
 const log=(data,quit=false)=>window.__TAURI__.core.invoke('message',{msg:{type:'qa',data,quit}});
 const wait=async q=>{for(let i=0;i<200;i++){if(q())return;await new Promise(r=>setTimeout(r,60))}throw Error('Timeout '+q)};
 const check=(v,why)=>{if(!v)throw Error(why)};
 let errors=0;
 const err=e=>{errors++;log(['error',String(e.message||e.reason||e.type)])};
 addEventListener('error',err);addEventListener('unhandledrejection',err);
 try{
  if(localStorage.aoiActive)throw Error('QA not isolated');
  player.muted=true;
  await wait(()=>current&&version&&!loading);
  const old={shape:store.shape||'wide',theme:store.theme||'rose',wave:libraryWave.checked,fx:JSON.stringify(fx)};
  store.shape='wide';store.theme='miku';themeApply();
  libraryWave.checked=true;libraryWave.onchange();
  const t=rows.find(t=>t.hasAudio&&t.format==='MP3'&&t.pics.length&&t.seconds>100&&t.seconds<400);
  pick(t,true);
  await wait(()=>player.currentTime>.2&&image.naturalWidth&&peaks&&$('waveform').clientHeight>1);
  const data=peaks;
  check($('playStatus').textContent===tr('Сейчас играет')&&data.some(x=>x>0),'Play indicator or wave');
  let loads=0;player.addEventListener('loadstart',()=>loads++);
  libraryWave.click();
  check(!$('waveform').clientWidth,'Wave toggle');
  $('seek').value=350;$('seek').dispatchEvent(new Event('input'));
  await wait(()=>!player.seeking&&player.currentTime>.34*player.duration);
  setStage(true);
  await wait(()=>$('waveform').clientWidth>0&&$('coming').childElementCount>0);
  check(data===peaks,'Repeated waveform decode');
  for(const key of Object.keys(themes)){
   store.theme=key;themeApply();
   for(const shape of ['wide','album','fit','vinyl']){
    store.shape=shape;themeApply();
    const art=$('artBox').getBoundingClientRect();
    check(art.width>0&&art.height>0&&$('right').scrollWidth<=$('right').clientWidth+2,'Layout '+key+' '+shape)
   }
  }
  setStage(false);libraryWave.click();
  check($('waveform').clientWidth>0&&peaks===data,'Lost wave');
  $('eq').click();
  const curve=$('eqLine').getAttribute('d');
  const band=document.querySelector('[data-band="2"]');
  band.value=+band.value===6?-3:6;band.dispatchEvent(new Event('input'));
  check($('eqLine').getAttribute('d')!==curve,'Stale EQ plot');
  $('fxTab').click();
  check(document.querySelectorAll('#presets button svg').length===8,'Missing preset icon');
  $('doneFx').click();
  check(!player.paused&&current===t&&!loads,'Playback reset');
  player.pause();await wait(()=>$('playStatus').textContent===tr('На паузе'));
  store.shape=old.shape;store.theme=old.theme;fx=JSON.parse(old.fx);updateStudio();themeApply();
  libraryWave.checked=old.wave;libraryWave.onchange();
  check(!errors,'Uncaught error');
  await log(['appearance-pass',rows.length,data.length,loads,errors],true)
 }catch(e){await log(['failed',String(e),e.stack?.slice(0,200)],true)}
})();

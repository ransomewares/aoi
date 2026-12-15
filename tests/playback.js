(async()=>{
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const log=(data,quit=false)=>window.__TAURI__.core.invoke('message',{msg:{type:'qa',data,quit}});
 const wait=async q=>{for(let i=0;i<110;i++){if(q())return;await sleep(85)}throw Error("Timeout "+q)};
 const memory=()=>Math.round((performance.memory?.usedJSHeapSize||0)/1048576);
 const state=()=>[current?.format,ready,player.readyState,!!player.paused,Math.round(player.currentTime),Math.round(player.duration),player.error?.code,!$('toast').hidden,memory(),document.images.length];
 let errs=0,loads=0;player.addEventListener('loadstart',()=>loads++);
 player.addEventListener('error',()=>{errs++;log(['play-error',player.error?.code,...state()])});
 window.addEventListener('error',e=>{errs++;log(['error',e.message,e.lineno])});
 window.addEventListener('unhandledrejection',e=>{errs++;log(['error',String(e.reason)])});
 try{
  if(localStorage.aoiActive)throw Error('QA not isolated');
  player.muted=true;
  await wait(()=>current&&version&&!loading);
  await sleep(600);
  await log(['library',rows.length,state()]);
  const ref=rows.find(t=>t.format==='MP3'&&t.pics.length&&t.hasAudio&&t.seconds>90&&t.seconds<600);
  if(!ref)throw Error('Provide an MP3 beatmap with background and duration between 90s and 600s');
  pick(ref,true);await wait(()=>ready&&image.naturalWidth&&player.currentTime>.25);
  await log(['start',...state()]);
  player.currentTime=player.duration*.81;await wait(()=>!player.seeking&&player.readyState>=2&&player.currentTime>player.duration*.79);
  await sleep(350);await log(['seek',...state()]);
  setStage(true);await wait(()=>peaks&&peaks.some(x=>x>0));await log(['wave',peaks.length,...state()]);
  const ogg=rows.find(t=>t.format==='OGG'&&t.hasAudio&&t.seconds>20);
  if(ogg){pick(ogg,true);await wait(()=>ready&&player.currentTime>.18&&Number.isFinite(player.duration));player.currentTime=.56*player.duration;await wait(()=>!player.seeking&&player.readyState>=2);await log(['ogg',...state()])}
  setStage(false);await sleep(660);pick(ref,true);await wait(()=>player.currentTime>.1&&current===ref);
  document.querySelector('[data-preset="Nightcore"]').click();
  const start=performance.now(),init=loads;
  for(let i=0;i<250;i++){
   if(i===140)setStage(true);
   move(i%6===5?-1:1,true);await sleep(16);
  }
  await sleep(1000);await log(['fast',Math.round(performance.now()-start),250,loads-init,errs,player.playbackRate,...state()]);
  for(let i=0;i<45;i++){move(1,true);await sleep(278);if(i===15){await log(['mid-test',...state()]);await sleep(1400)}}
  await sleep(1300);await log(['normal',45,loads-init,errs,...state()]);
  setStage(false);await sleep(100);for(let i=0;i<50;i++){scrollEl.scrollTop=i*rh*8;await sleep(24)}
  pick(ref,true);await sleep(1450);await log(['end',...state(),document.querySelectorAll('.leaving').length,thumbsRunning]);
  $('neutral').click();player.pause();
  const original=store.theme||'rose',shape=store.shape||'wide';
  if(document.querySelectorAll('[data-theme-key]').length!==9)throw Error('Missing theme');
  for(const name of ['miku','winter','teto']){
   document.querySelector('header .brandMark').click();
   document.querySelector('[data-theme-key="'+name+'"]').click();$('themes').close();
   const emblem=document.querySelector('header .brandMark img');
   await wait(()=>emblem?.naturalWidth>0);await log(['mark',document.documentElement.dataset.theme,emblem.naturalWidth]);
  }
  document.querySelector('[data-shape="vinyl"]').click();
  await sleep(650);
  const disk=$('record').getBoundingClientRect(),cover=$('image').getBoundingClientRect(),box=$('artBox').getBoundingClientRect();
  if(!disk.width||disk.right<=cover.right||disk.right>box.right+1||Math.abs(cover.width-cover.height)>1)throw Error('Vinyl layout');
  await log(['vinyl',Math.round(cover.width),Math.round(disk.width)]);
  store.theme=original;store.shape=shape;themeApply();
  $('settings').click();document.querySelector('#prefs [data-language="en"]').click();await sleep(140);
  if(document.querySelector('[data-theme-key="teto"]').textContent!=='Teto'||document.querySelector('[data-theme-key="miku"]').textContent!=='Miku')throw Error('English theme names');
  await log(['lang',language,$('prefs').querySelector('h2').textContent,$('hardware').disabled,$('hardware').checked,$('prefs').scrollHeight-$('prefs').clientHeight]);
  const startHardware=$('hardware').checked;
  $('hardware').click();await wait(()=>!$('hardware').disabled);await log(['toggle',await window.__TAURI__.core.invoke('hardware',{enabled:null})]);
  $('hardware').click();await wait(()=>!$('hardware').disabled);if(startHardware!==$('hardware').checked)throw Error('Preference not restored');
  document.querySelector('#prefs [data-language="ru"]').click();$('prefs').close();
  if(document.querySelector('[data-theme-key="teto"]').textContent!=='Тето'||document.querySelector('[data-theme-key="miku"]').textContent!=='Мику')throw Error('Russian theme names');
  await sleep(4000);
  await log(['pause',errs,graph.c.state,...state()]);
  if(graph.c.state!=='suspended')throw Error('Audio still running on pause');
  document.querySelector('[data-preset="Daybreak"]').click();
  if(!graph.room||!graph.echo)throw Error('Missing effects');
  const pos=player.currentTime;
  playNow();await wait(()=>graph.c.state==='running'&&player.currentTime>pos+.25);
  await log(['resume',graph.c.state,player.playbackRate,graph.room.amount,graph.echo.amount]);
  $('neutral').click();
  await wait(()=>!graph.room&&!graph.echo&&player.playbackRate===1);
  toggle();move(1);await wait(()=>ready&&player.readyState>=1);
  if(!player.paused||wantPlay)throw Error('Changing tracks ignored pause');
  playNow();await wait(()=>!player.paused&&player.currentTime>.2);
  if(errs)throw Error('Media or script errors');
  await log(['pass',errs,...state()],true)
 }catch(e){await log(['failed',String(e),...state()],true)}
})()

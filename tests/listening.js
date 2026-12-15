// Run in a separate --features qa profile. This writes only to the QA export folder.
(async()=>{
 const log=(data,quit=false)=>window.__TAURI__.core.invoke('message',{msg:{type:'qa',data,quit}});
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const wait=async q=>{for(let i=0;i<220;i++){if(q())return;await sleep(50)}throw Error('Timeout '+q)};
 const check=(v,m)=>{if(!v)throw Error(m)};
 const errors=[];
 addEventListener('error',e=>errors.push(String(e.message)));
 addEventListener('unhandledrejection',e=>errors.push(String(e.reason)));
 let saved=[];
 try{
  check(!localStorage.aoiActive,'QA not isolated');player.muted=true;
  await wait(()=>current&&version&&!loading);
  const [a,b]=rows.filter(t=>t.hasAudio&&t.format==='MP3'&&t.pics.length&&t.seconds>90);
  check(a&&b&&a.key!==b.key,'Need two songs');
  saved=['aoiDiscord','audioFX','cardShape','trackSound.'+a.key,'trackSound.'+b.key].map(k=>[k,localStorage.getItem(k)]);
  for(const [k] of saved.slice(3))localStorage.removeItem(k);
  $('neutral').click();
  pick(a,true);await wait(()=>ready&&player.currentTime>.2&&image.naturalWidth);
  $('fx').click();document.querySelector('[data-preset="Nightcore"]').click();
  $('trackOnly').click();
  const band=document.querySelector('[data-band="3"]');band.value=4;band.dispatchEvent(new Event('input'));
  $('doneFx').click();await sleep(420);
  check(fx.mode==='Nightcore'&&fx.curve[3]===4&&player.playbackRate===1.5,'Personal sound');
  pick(b,true);await wait(()=>ready&&player.currentTime>.2);
  check(player.playbackRate===1&&!fx.curve[3]&&!$('trackOnly').checked,'Preset leaked');
  pick(a,true);await wait(()=>ready&&player.currentTime>.2&&image.naturalWidth&&!pendingImage&&!document.querySelector('.leaving'));
  check(fx.mode==='Nightcore'&&fx.curve[3]===4&&$('trackOnly').checked,'Preset not restored');
  $('trackOnly').click();check(!fx.curve[3]&&fx.speed===100,'Did not return to shared settings');
  await log(['sound-pass']);
  const start=player.currentTime;let loads=0,pauses=0;
  player.addEventListener('loadstart',()=>loads++);player.addEventListener('pause',()=>pauses++);
  $('settings').click();document.querySelector('[data-page=discordPage]').click();
  if(!$('discordOn').checked)$('discordOn').click();
  await wait(()=>$('discordState').textContent===tr('Нет соединения. Открой Discord на компьютере.'));
  $('discordOn').click();$('prefs').close();await sleep(320);
  $('immerse').click();await wait(()=>$('immersion').open&&$('cinemaArt').firstChild?.naturalWidth&&$('cinemaWave').width>500);
  await sleep(350);check($('cinemaTitle').textContent===a.title,'Immersive metadata');
  await log(['cinema-size',innerWidth,innerHeight,$('immersion').clientWidth,$('immersion').clientHeight]);
  $('cinemaSeek').value=3500;$('cinemaSeek').dispatchEvent(new Event('input'));
  await wait(()=>!player.seeking&&player.currentTime>.34*player.duration);
  $('cinemaShare').click();await wait(()=>$('cardDialog').open&&!$('saveCard').disabled);
  const dimensions=[];
  for(const shape of ['square','story','wide','banner']){
   document.querySelector('[data-card="'+shape+'"]').click();
   $('saveCard').click();await wait(()=>!$('saveCard').disabled);
   check($('cardMessage').textContent===tr('Карточка сохранена в папке Cards'),'PNG '+shape);
   dimensions.push([$('socialCanvas').width,$('socialCanvas').height])
  }
  await log(['cards-pass',dimensions]);
  $('cardDialog').close();await sleep(270);$('immersion').close();await sleep(580);
  check(!document.querySelector('dialog[open]')&&!player.paused&&player.currentTime>start&&!pauses&&!loads,'Playback interrupted');
  await openCard(b);check(current===a&&!player.paused,'Context card switched track');$('cardDialog').close();
  check(!errors.length,errors.join(','));
  await log(['listening-pass',loads,pauses,errors.length])
 }catch(e){await log(['failed',String(e),errors.slice(0,2),e.stack?.slice(0,130)])}
 finally{
  for(const [key,value] of saved){if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value)}
  await log(['listening-exit'],true)
 }
})();

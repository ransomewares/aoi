// Run only with --features qa and an isolated AOI_TEST directory. Compare identical scenarios on the same display.
(async()=>{
 const log=(data,quit=false)=>window.__TAURI__.core.invoke('message',{msg:{type:'qa',data,quit}});
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const frame=()=>new Promise(r=>requestAnimationFrame(r));
 const wait=async q=>{for(let i=0;i<200;i++){if(q())return;await sleep(60)}throw Error("Timeout "+q)};
 const check=(v,m)=>{if(!v)throw Error(m)};
 let errors=0,loads=0,pauses=0;
 const err=e=>{errors++;log(['error',String(e.message||e.reason||e.type),e.lineno,e.filename?.split('/').pop()])};
 addEventListener('error',err);addEventListener('unhandledrejection',err);
 player.addEventListener('error',err);player.addEventListener('loadstart',()=>loads++);
 player.addEventListener('pause',()=>pauses++);
 let measuring=false,prev=0,intervals=[],paint=0;
 function sample(t){
  if(!measuring)return;
  if(prev)intervals.push(t-prev);
  prev=t;paint=requestAnimationFrame(sample)
 }
 async function measure(name,task){
  await sleep(160);intervals=[];prev=0;measuring=true;
  sample(await frame());await task();await frame();
  measuring=false;cancelAnimationFrame(paint);
  const a=intervals.slice().sort((x,y)=>x-y),q=f=>+a[Math.floor(f*(a.length-1))].toFixed(1);
  await log(['frames',name,a.length,q(.5),q(.95),q(.99),q(1),a.filter(n=>n>16.9).length,a.filter(n=>n>33.5).length])
 }
 try{
  check(!localStorage.aoiActive,'QA not isolated');player.muted=true;
  await wait(()=>current&&version&&!loading);
  const saved={theme:store.theme||'rose',shape:store.shape||'wide',animations:read('animations',true)};
  store.theme='rose';store.shape='wide';themeApply();write('animations',true);applyMotion();
  const tracks=rows.filter(t=>t.hasAudio&&t.pics.length&&t.format==='MP3'&&t.seconds>90&&t.seconds<400).slice(0,7);
  check(tracks.length===7,'Provide seven MP3s with covers');
  pick(tracks[0],true);follow(tracks[0]);await wait(()=>ready&&player.currentTime>.2&&image.naturalWidth);
  await sleep(1800);
  await log(['config',rows.length,innerWidth,innerHeight,devicePixelRatio,document.hidden,$('hardware').checked,canMove()]);
  const init=loads,paused=pauses;
  await measure('playing',()=>sleep(1250));
  await measure('views',async()=>{
   for(let i=0;i<8;i++){
    $(i%2?'toLibrary':'toStage').click();await sleep(530);
    check(focusMode===!(i%2),'View switch lost')
   }
  });
  await measure('dialogs',async()=>{
   for(const [button,dialog] of [['fx','effects'],['settings','prefs'],['queue','lineup'],['eq','effects'],['theme','themes'],['saveOpen','downloads']]){
    $(button).click();await sleep(355);check($(dialog).open,dialog);$(dialog).close();await sleep(255)
   }
  });
  $('theme').click();await sleep(375);
  await measure('themes',async()=>{
   for(const key of ['miku','teto','snow','winter','iris','rose']){
    document.querySelector('[data-theme-key="'+key+'"]').click();await sleep(380)
   }
  });$('themes').close();await sleep(360);
  await measure('scroll',async()=>{
   const start=performance.now();
   for(let t=start;t-start<2300;t=await frame())scrollEl.scrollTop=Math.floor((t-start)*2.65);
  });
  check(loads===init&&paused===pauses&&!player.paused,'Unexpected reload or pause');
  await measure('covers',async()=>{for(const t of tracks){pick(t,true);await sleep(690)}});
  await wait(()=>ready&&player.currentTime>0&&!document.querySelector('.leaving'));
  const last=tracks.at(-1);
  check(image.src.startsWith('blob:')&&current===last,'Missing final cover');
  if(navigator.mediaSession)await wait(()=>navigator.mediaSession.metadata?.artwork.length);
  $('expand').click();await wait(()=>$('viewer').open&&$('full').naturalWidth===image.naturalWidth);
  $('viewer').close();await sleep(330);
  await measure('burst',async()=>{
   for(let i=0;i<12;i++){$(i%2?'toLibrary':'toStage').click();await sleep(58)}
   await sleep(630)
  });
  await log(['motion-end',focusMode,errors,document.querySelectorAll('.leaving').length,document.images.length]);
  check(!focusMode&&!errors&&!player.paused,'Incorrect final view, audio or script failure');
  $('toStage').click();$('toLibrary').click();await sleep(390);
  check(!focusMode,'Same-frame reversal lost');
  write('animations',false);applyMotion();
  $('toStage').click();$('toLibrary').click();await frame();
  check(!canMove()&&!focusMode&&!document.getAnimations().some(a=>a.id==='aoi-motion'),'Reduced motion');
  check(!document.querySelector('.leaving')&&!errors,'Stale cover or animation error');
  player.pause();store.theme=saved.theme;store.shape=saved.shape;write('animations',saved.animations);applyMotion();themeApply();
  await log(['motion-pass'],true)
 }catch(e){await log(['failed',String(e),e.stack?.slice(0,200)],true)}
})();

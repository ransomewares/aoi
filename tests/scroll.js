(async()=>{
 const log=(data,quit=false)=>window.__TAURI__.core.invoke('message',{msg:{type:'qa',data,quit}});
 const sleep=ms=>new Promise(r=>setTimeout(r,ms)),frame=()=>new Promise(r=>requestAnimationFrame(r));
 const wait=async q=>{for(let i=0;i<100;i++){if(q())return;await sleep(85)}throw Error("Timeout "+q)};
 const clockMs=()=>performance.now();
 let errors=0,loads=0;
 const err=e=>{errors++;log(['error',e.message||String(e.reason||e.type)])};
 addEventListener('error',err);addEventListener('unhandledrejection',err);
 player.addEventListener('loadstart',()=>loads++);player.addEventListener('error',err);
 try{
  if(localStorage.aoiActive)throw Error('QA not isolated');
  player.muted=true;
  const began=performance.now();
  for(let i=0;i<600&&!current;i++)await sleep(50);
  await wait(()=>current&&version&&!loading);
  await log(['library-ready',Math.round(performance.now()-began),rows.length]);
  await sleep(600);
  shuffle=false;scope=null;onlyFav=false;filter();scrollEl.scrollTop=0;render(true);
  const a=shown.findIndex((t,i)=>t.hasAudio&&shown[i+1]?.hasAudio);
  const ref=shown[a],second=shown[a+1];
  pick(ref,true);await wait(()=>ready&&player.currentTime>.25);
  render(true);
  const prevButton=visible.get(a).querySelector('.overlay');
  const nextButton=visible.get(a+1).querySelector('.overlay');
  nextButton.click();await wait(()=>current===second&&ready&&player.currentTime>.25);
  const priorLoads=loads;
  nextButton.click();await sleep(300);
  const pauseOk=player.paused&&loads===priorLoads;
  prevButton.click();await sleep(380);
  if(!pauseOk||current!==ref||player.paused)throw Error('Stale thumbnail handler');
  await log(['cover-button',pauseOk,current===ref,player.paused,loads-priorLoads]);
  pick(ref,true);await wait(()=>ready&&player.currentTime>.25);
  const seen=new Set(),times=[];
  const measure=()=>{const t=clockMs();render();times.push(clockMs()-t);for(const r of visible.values())seen.add(r)};
  for(let i=0;i<240;i++){scrollEl.scrollTop=i*rh*23;measure();if(i%3===0)await frame()}
  await sleep(440); times.sort((a,b)=>a-b);
  if(seen.size>60)throw Error('Too many library rows');
  for(const [i,row] of visible)if(row.song!==shown[i]||row.querySelector('strong').textContent!==shown[i].title)throw Error('Bad track binding');
  await log(['scroll',shown.length,seen.size,+times.reduce((x,y)=>x+y,0).toFixed(1),+times[228].toFixed(2),thumbsRunning]);
  $('queue').click();await sleep(180);

  await sleep(550);
  const q=$('queueRows'),elapsed=[],count=q.querySelectorAll('.item').length;
  for(let i=0;i<20;i++){
   const start=clockMs();
   q.querySelector('.item .handle').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown'}));q.getBoundingClientRect();
   elapsed.push(clockMs()-start);await frame()
  }
  await log(['queue',up.length,count,+elapsed.reduce((a,b)=>a+b).toFixed(1),+Math.max(...elapsed).toFixed(2),document.images.length]);
  q.scrollTop=q.scrollHeight;await sleep(260);
  const last=q.querySelectorAll('.item .grow strong');
  await log(['queue-end',last[last.length-1]?.textContent===up.at(-1)?.title,q.scrollHeight]);
  if(count>40||last[last.length-1]?.textContent!==up.at(-1)?.title)throw Error('Queue window');
  const startCount=loads;
  for(let i=0;i<500;i++){move(i%5===3?-1:1,true);if(i%5===0)await frame()}
  await sleep(800);
  await log(['skip',500,loads-startCount,errors,current?.hasAudio,!player.paused,ready,player.currentTime>0,document.images.length]);
  $('lineup').close();await sleep(700);
  pick(ref,true);await wait(()=>ready&&player.currentTime>.25);
  const initial=loads;
  move(1,true);move(1,true);toggle();await sleep(470);
  await log(['cancel',!wantPlay,player.paused,loads-initial]);
  playNow();await wait(()=>!player.paused&&player.currentTime>.15);
  if(errors||$('queueRows').querySelector('.item'))throw Error('Detached queue');
  await log(['done',errors,document.images.length,thumbsRunning],true)
 }catch(e){await log(['failed',String(e),e.stack?.slice(0,200)],true)}
})();

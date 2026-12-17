'use strict';
// A single active transport drives the UI. The second deck is only prepared
// near the end of a song, and never advances the queue until playback succeeds.
const transitions=(()=>{
 const smart=$('smart'),trim=$('trim'),normal=$('normalize'),fade=$('crossfade');
 let pending=null,outgoing=null,cleanup=0,alarm=0,leadRequest=null,failedKey='',allowIntro=true,guard=0;
 const needsLevel=()=>normal.checked||trim.checked;
 const soundFor=t=>loadSound('trackSound.'+t.key)||loadSound('audioFX')||baseSound;
 const delay=()=>Number(fade.value);
 function label(){
  $('fadeLabel').textContent=delay()?delay()+tr(' сек'):tr('Выкл.');
  fade.setAttribute('aria-valuetext',$('fadeLabel').textContent);bar('crossfade')
 }
 fade.value=read('crossfade',0);label();
 for(const input of [normal,trim,smart]){
  input.checked=read(input.id,input===smart);
  input.onchange=()=>{
   write(input.id,input.checked);
   if(input===smart){
    if(shuffle){
     forgetQueueEdit();
     const pins=up.slice(0,manual);
     up=pins.concat(randomized(up.slice(manual),pins.at(-1)||current));queueChanged()
    }
    paintModes()
   }else{
    applyLevel(graph,current);requestAnalysis()
   }
   releaseNext();tick()
  }
 }
 fade.oninput=()=>{label();write('crossfade',delay());releaseNext();if(!delay())finishFade();tick()};
 window.addEventListener('aoi-language',label);

 function applyLevel(g,t,immediate=false){
  if(!g)return;
  const analysis=t&&waveCache.get(t.key);
  // Start a new, unmeasured song a little quieter until the first scan finishes.
  const waiting=normal.checked&&t&&!analysis&&immediate&&g===graph;
  if(g===graph){
   clearTimeout(guard);
   if(waiting)guard=setTimeout(()=>applyLevel(g,t),3500)
  }
  const db=normal.checked&&t?analysis?.gain??(waiting?-6:0):0;
  const param=g.level.gain,now=g.c.currentTime,value=10**(db/20);
  param.cancelScheduledValues(now);
  if(immediate)param.setValueAtTime(value,now);
  else param.setTargetAtTime(value,now,.18)
 }
 function skipIntro(start){
  if(!trim.checked||!allowIntro||!ready||!start||loopA!==null||player.seeking)return;
  if(player.currentTime<Math.min(.6,start)&&start<player.duration-.2){
   allowIntro=false;player.currentTime=start
  }
 }
 async function analyze(t,v,signal){
  if(waveCache.has(t.key))return waveCache.get(t.key);
  const r=await fetch('http://beats.localhost/wave/'+v+'/'+t.id,{signal});
  if(!r.ok)return;
  const data=await r.json(),bins=data.bins||data;
  if(signal.aborted||version!==v||bins.length!==850)return;
  const value={peaks:Float32Array.from(bins,x=>x/255),start:data.start||0,tail:data.tail||0,gain:data.gain||0};
  if(waveCache.size>=24)waveCache.delete(waveCache.keys().next().value);
  waveCache.set(t.key,value);
  return value
 }
 function requestAnalysis(){
  clearTimeout(waveTimer);
  if(!current||!ready||!Number.isFinite(player.duration))return;
  const n=token,v=version,t=current;
  const cached=waveCache.get(t.key);
  if(cached){
   peaks=cached.peaks;paintWave();skipIntro(cached.start);applyLevel(graph,t);return
  }
  if(trim.checked&&allowIntro&&player.currentTime<.6&&!leadRequest){
   leadRequest=new AbortController();
   fetch('http://beats.localhost/intro/'+v+'/'+t.id,{signal:leadRequest.signal})
    .then(r=>r.ok?r.json():null).then(info=>{if(n===token&&v===version)skipIntro(info?.start)}).catch(()=>{})
  }
  if(waveKey===n||player.duration>7200||(!needsLevel()&&(document.hidden||!waveVisible()||player.duration>900)))return;
  waveTimer=setTimeout(async()=>{
   if(n!==token||v!==version||waveKey===n||(!needsLevel()&&(document.hidden||!waveVisible())))return;
   if(!needsLevel()&&(saving||scrollEl.classList.contains('flinging'))){requestAnalysis();return}
   waveKey=n;waveRequest=new AbortController();
   try{
    const a=await analyze(t,v,waveRequest.signal);
    if(!a||n!==token||v!==version)return;
    peaks=a.peaks;paintWave();applyLevel(graph,t);skipIntro(a.start);tick()
   }catch{/* Playback works without analysis. */}
  },needsLevel()?130:inStage()?350:1100)
 }
 function resetGain(g,value){
  if(!g)return;
  g.fade.gain.cancelScheduledValues(0);g.fade.gain.setValueAtTime(value,g.c.currentTime)
 }
 function dispose(deck){
  if(!deck||deck===player)return;
  resetGain(channels.get(deck),0);
  deck.onloadeddata=null;deck.pause();deck.removeAttribute('src');deck.load();deck.preload='metadata'
 }
 function releaseNext(){
  if(!pending)return;
  pending.abort.abort();dispose(pending.deck);pending=null
 }
 function finishFade(){
  clearTimeout(cleanup);
  if(outgoing){dispose(outgoing);outgoing=null;resetGain(graph,1)}
 }
 function stop(){
  clearTimeout(alarm);clearTimeout(guard);finishFade();releaseNext();
  leadRequest?.abort();leadRequest=null;allowIntro=true;failedKey='';
  resetGain(graph,1);applyLevel(graph,null,true)
 }
 function ramp(g,start,len,into){
  const param=g.fade.gain;
  param.cancelScheduledValues(0);
  param.setValueAtTime(into?0:1,start);
  for(let i=1;i<=32;i++){
   const angle=Math.PI*i/64;
   param.linearRampToValueAtTime(into?Math.sin(angle):Math.cos(angle),start+len*i/32)
  }
 }
 function adopt(job){
  clearTimeout(alarm);clearTimeout(guard);leadRequest?.abort();leadRequest=null;allowIntro=false;
  pending=null;outgoing=player;player=job.deck;failedKey='';
  const start=graph.c.currentTime;
  ramp(graph,start,job.length,false);
  graph=job.channel;ramp(graph,start,job.length,true);
  cleanup=setTimeout(finishFade,Math.ceil(job.length*1000)+40)
 }
 function eligible(){
  if(window.aoiParty?.active)return false;
  return ready&&graph&&!loading&&!player.paused&&!player.ended&&!player.seeking&&
   Number.isFinite(player.duration)&&loopA===null&&!exportView()
 }
 function canMix(){
  return delay()>0&&$('autonext').checked&&repeat!==2&&sleepAt!==-1&&
   (!sleepAt||sleepAt>Date.now()+delay()*1000)
 }
 function remaining(){
  const tail=trim.checked?waveCache.get(current.key)?.tail||0:0;
  return (player.duration-player.currentTime-tail)/player.playbackRate
 }
 function valid(job){
  return pending===job&&job.version===version&&job.token===token&&canMix()&&eligible()&&
   (job.cycle?repeat===1&&!up.length&&order===job.order&&shuffle===job.shuffle:up[0]===job.song)
 }
 function prepare(song,cycle){
  const deck=decks.find(d=>d!==player),channel=channelFor(deck);
  const job=pending={deck,channel,token,version,song,cycle,order,shuffle,abort:new AbortController()};
  resetGain(channel,0);
  deck.muted=player.muted;deck.volume=player.volume;
  const stored=soundFor(song),f=stored.on?stored:baseSound;
  deck.defaultPlaybackRate=f.speed/100;deck.preservesPitch=f.lock;
  applyChannel(channel,f);
  deck.onloadeddata=async()=>{
   if(pending!==job)return;
   deck.onloadeddata=null;deck.playbackRate=f.speed/100;
   if(needsLevel()&&deck.duration<=7200){
    try{
     const info=await analyze(song,job.version,job.abort.signal);
     if(job!==pending)return;
     if(trim.checked&&info?.start&&info.start<deck.duration-.2)deck.currentTime=info.start
    }catch{}
   }
   if(job!==pending)return;
   applyLevel(channel,song,true);job.ready=true;tick()
  };
  deck.preload='auto';deck.src=sourceUrl(deck,song)
 }
 async function begin(job){
  job.starting=true;
  try{await job.deck.play()}catch{
   if(pending===job){failedKey=job.song.key;releaseNext()}return
  }
  if(!valid(job)||remaining()<=.05||job.deck.paused){
   if(pending===job)releaseNext();return
  }
  job.length=Math.min(remaining(),job.length);
  if(job.cycle){up=job.cycle;manual=0}
  const next=up.shift();manual=Math.max(0,manual-1);
  pick(next,true,'blend',job);follow(next)
 }
 function tick(){
  clearTimeout(alarm);
  if(pending&&(!valid(pending)||pending.deck.error)){
   if(pending.deck.error)failedKey=pending.song.key;
   releaseNext()
  }
  if(!eligible()||outgoing)return;
  const left=remaining();
  if(left<=0&&trim.checked&&player.currentTime<player.duration-.05){
   releaseNext();player.currentTime=player.duration;return
  }
  if(!canMix()||left>delay()+7||left<=.08)return;
  if(!pending){
   const cycle=!up.length&&repeat===1?(shuffle?randomized(order):order.slice()):null;
   const song=cycle?.[0]||up[0];
   if(window.aoiMoments?.startOf(song)>0)return;
   if(!song?.hasAudio||song===current||failedKey===song.key)return;
   prepare(song,cycle)
  }
  if(pending.starting)return;
  if(pending.ready&&!pending.deck.seeking&&pending.deck.readyState>=2){
   const deck=pending.deck;
   const max=Math.min(delay(),player.duration/player.playbackRate*.45,(deck.duration-deck.currentTime)/deck.playbackRate*.45);
   if(left<=max&&max>.1){pending.length=max;begin(pending);return}
   if(left-max<.4)alarm=setTimeout(tick,Math.max(15,(left-max)*1000))
  }
 }
 onMedia('seeking',()=>{allowIntro=false;releaseNext();finishFade()});
 onMedia('pause',()=>{if(player.paused){clearTimeout(alarm);releaseNext();finishFade()}});
 onMedia('error',()=>{releaseNext();finishFade()});
 for(const name of ['playing','timeupdate','seeked','ratechange'])onMedia(name,tick);
 onMedia('play',()=>applyLevel(graph,current,true));
 window.addEventListener('aoi-track',()=>applyLevel(graph,current,true));
 for(const deck of decks)deck.addEventListener('ended',()=>{if(deck===outgoing)finishFade()});
 window.addEventListener('pagehide',stop);
 return {adopt,stop,requestAnalysis}
})();

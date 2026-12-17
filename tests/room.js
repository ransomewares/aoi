// Isolate client playback from the network. The paired socket test runs in server/runtime.test.mjs.
(async()=>{
 const log=(data,quit=false)=>window.__TAURI__.core.invoke('message',{msg:{type:'qa',data,quit}});
 const sleep=ms=>new Promise(r=>setTimeout(r,ms)),errors=[];
 const wait=async q=>{for(let i=0;i<350;i++){if(q())return;await sleep(50)}throw Error("Timeout "+q)};
 const check=(v,m)=>{if(!v)throw Error(m)};
 addEventListener('error',e=>errors.push(String(e.message)));
 addEventListener('unhandledrejection',e=>errors.push(String(e.reason)));
 try{
  check(!localStorage.aoiActive,'QA not isolated');
  decks.forEach(d=>d.muted=true);
  await wait(()=>current&&version&&!loading);await sleep(600);
  for(const d of $$('dialog[open]'))d.close();
  const [a,b]=rows.filter(t=>t.hasAudio&&t.format==='MP3'&&t.pics.length&&t.setId>0&&t.seconds>90);
  const channel='4'.repeat(64),sent=[];
  let socket;
  window.WebSocket=class{
   constructor(){socket=this;this.readyState=1}
   send(text){sent.push(JSON.parse(text))}
   emit(msg){this.onmessage({data:JSON.stringify(msg)})}
   close(){this.readyState=3}
  };
  window.aoiRoomTicket=async room=>({room,ticket:'5'.repeat(64)});
  const members=[{uid:1,name:'First'},{uid:2,name:'Second'}];
  const roster=host=>socket.emit({type:'members',members,host,self:2});
  const track={id:b.setId,key:b.syncId},next={id:a.setId,key:a.syncId};
  const state={type:'state',track,next:[next],at:24,playing:true,fx:soundPacket.encode(soundPacket.decode('2'))};
  pick(a,false);await wait(()=>ready&&Number.isFinite(player.duration));
  const volume=player.volume,initial=up[0];
  aoiMoments.openLink(aoiOrigin+'/listen#'+channel);
  check(!socket&&$('resonance').open,'join must be explicit');
  $('friends').querySelector('.mini').click();await wait(()=>socket);roster(1);
  socket.emit(state);await wait(()=>current===b&&fx.speed===150&&player.currentTime>=24&&!player.paused);
  check(player.volume===volume,'volume changed');
  socket.emit({...state,at:36,playing:false});await wait(()=>player.paused&&Math.abs(player.currentTime-36)<.1);
  enqueue(a,false);check(sent.some(m=>m.type==='add'),'no request');
  socket.emit({...state,track:{id:99999999,key:'s99999999'}});check($('friends').textContent.includes('99999999'),'missing map');
  socket.emit(state);await wait(()=>!player.paused);
  roster(2);await wait(()=>sent.some(m=>m.type==='state'));
  check(up[0]===a,'shared queue');
  socket.emit({type:'add',track:next,from:1});await sleep(200);
  check(!$('resPresence').hidden,'avatar');
  socket.onclose();check(up[0]===initial&&!aoiParty.active,'personal queue');
  check(!errors.length,errors.join(', '));
  await log(['done',sent.length],true)
 }catch(e){await log(['failed',String(e),e.stack?.slice(0,200),errors],true)}
})();

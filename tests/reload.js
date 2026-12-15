(async()=>{
 const log=(data,quit=false)=>window.__TAURI__.core.invoke('message',{msg:{type:'qa',data,quit}});
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const wait=async q=>{for(let i=0;i<200;i++){if(q())return;await sleep(65)}throw Error("Timeout "+q)};
 try{
  if(localStorage.aoiActive)throw Error('QA not isolated');
  player.muted=true;
  await wait(()=>current&&version&&!loading&&ready&&player.readyState>=1);
  if(!sessionStorage.qaReattach){
   const t=rows.find(t=>t.hasAudio&&t.format==='MP3'&&t.pics.length&&t.seconds>120);
   $('remember').checked=true;write('remember',true);
   pick(t,false);await wait(()=>ready&&Number.isFinite(player.duration)&&player.duration>30);
   player.currentTime=21;await wait(()=>!player.seeking&&player.currentTime>20);
   saveSession();savePosition();
   sessionStorage.qaReattach=JSON.stringify({version,number:rows.length,id:t.id,queued:up.length});
   await log(['reload',version,rows.length]);location.reload();return
  }
  const prev=JSON.parse(sessionStorage.qaReattach);delete sessionStorage.qaReattach;
  await wait(()=>!player.seeking&&player.currentTime>20);
  if(prev.version!==version||prev.number!==rows.length||current.id!==prev.id||prev.queued!==up.length)throw Error('Lost session');
  await log(['restored',version,rows.length,up.length,Math.round(player.currentTime)],true)
 }catch(e){await log(['failed',String(e)],true)}
})();

// An isolated QA profile and real audio with at least two mapped beatmap sets.
(async()=>{
 const log=(data,quit=false)=>window.__TAURI__.core.invoke('message',{msg:{type:'qa',data,quit}});
 const sleep=ms=>new Promise(r=>setTimeout(r,ms)),errors=[];
 const wait=async q=>{for(let i=0;i<1200;i++){if(q())return;await sleep(50)}throw Error("Timeout "+q)};
 const check=(v,m)=>{if(!v)throw Error(m)};
 addEventListener('error',e=>errors.push(String(e.message)));
 addEventListener('unhandledrejection',e=>errors.push(String(e.reason)));
 try{
  check(!localStorage.aoiActive,'QA not isolated');
  decks.forEach(d=>d.muted=true);
  await wait(()=>current&&version&&!loading);await sleep(650);
  for(const d of $$('dialog[open]'))d.close();
  write('moments',[]);aoiMoments.refresh();
  const [a,b]=rows.filter(t=>t.hasAudio&&t.format==='MP3'&&t.pics.length&&t.setId>0&&t.seconds>90&&t.preview>0);
  check(a&&b,'Need two songs');
  pick(a,false);await wait(()=>ready&&Number.isFinite(player.duration)&&!image.hidden&&image.naturalWidth);
  await log(['library',rows.length,rows.filter(t=>t.preview>0).length]);
  aoiMoments.add(11);aoiMoments.add(27);
  $('momentsOpen').click();check($('pins').childElementCount===2,'two pins');
  $('pins').querySelector('[aria-pressed]').click();check(aoiMoments.startOf(a)===11,'preferred start');
  check(!$('mapPreview').hidden,'map preview');
  $('resonance').close();pick(b,false);await sleep(430);
  pick(a,false);await wait(()=>ready&&Math.abs(player.currentTime-11)<.25);
  aoiMoments.openLink('aoi://song/'+b.setId+'?t=21&fx=2');
  await wait(()=>ready&&!player.paused&&player.currentTime>20&&fx.speed===150&&image.naturalWidth&&!image.hidden);
  await log(['link',player.currentTime,fx.mode,errors]);
  $('momentsOpen').click();document.querySelector('[data-pane=clips]').click();
  $('clipSeconds').value=5;$('clipSeconds').oninput();aoiClipAt(12);
  for(const [style,aspect] of [['Vinyl','9:16'],['Cinema','16:9'],['Glass','1:1'],['Minimal','21:9']]){
   $('clipStyle').value=style;$('clipAspect').value=aspect;$('clipAspect').onchange();
   const time=performance.now();$('makeClip').click();await wait(()=>!$('makeClip').hidden);
   await log([style,$('clipStatus').title,Math.round(performance.now()-time),errors]);
   check(!$('clipFolder').hidden,'Clip export '+$('clipStatus').title)
  }
  $('resonance').close();$('immerse').click();await sleep(350);
  check($('immersion').open,'open scene');
  $('immersion').close();
  check(!errors.length,errors.join(', '));
  write('moments',[]);await log(['done',errors.length],true)
 }catch(e){await log(['failed',String(e),e.stack?.slice(0,200),errors],true)}
})();

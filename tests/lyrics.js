// Isolated QA only. The song stays on disk, fixture lyrics are synthetic.
(async()=>{
 const log=(data,quit=false)=>window.__TAURI__.core.invoke('message',{msg:{type:'qa',data,quit}});
 const sleep=ms=>new Promise(r=>setTimeout(r,ms)),errors=[];
 const wait=async q=>{for(let i=0;i<600;i++){if(q())return;await sleep(50)}throw Error("Timeout "+q)};
 const check=(v,m)=>{if(!v)throw Error(m)};
 const key=code=>document.body.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true,cancelable:true}));
 addEventListener('error',e=>errors.push(String(e.message)));
 addEventListener('unhandledrejection',e=>errors.push(String(e.reason)));
 try{
  check(!localStorage.aoiActive,'QA not isolated');
  decks.forEach(d=>d.muted=true);
  await wait(()=>current&&version&&!loading);await sleep(680);
  for(const d of $$('dialog[open]'))d.close();
  const [a,b]=rows.filter(t=>t.hasAudio&&t.seconds>100&&t.pics.length);
  const words=aoiLrc.parse('<tt xmlns="http://www.w3.org/ns/ttml"><body><p begin="1s"><span begin="1s" end="1.5s">A</span> <span begin="1.5s" end="2s">B</span></p></body></tt>')[0];
  check(words.words[0][2]==='A '&&words.end===2000,'TTML');
  pick(a,true);await wait(()=>ready&&!player.paused);
  key('KeyL');await wait(()=>$('songbook').open);
  const fixture='[00:02.00]<00:02.00>Audio <00:03.00>test<00:04.00>\n[00:05.00]First second\n[00:10.00]Third\n[00:15.00]Final';
  const click=HTMLInputElement.prototype.click;
  HTMLInputElement.prototype.click=function(){
   if(this.type!=='file')return click.call(this);
   const transfer=new DataTransfer();transfer.items.add(new File([fixture],'sample.lrc'));
   this.files=transfer.files;this.dispatchEvent(new Event('change'))
  };
  document.querySelector('.bookFoot .icon:last-child').click();
  $$('.lyricMenu button').find(b=>b.textContent.includes('TTML')).click();
  await wait(()=>$$('.lyricWord').length===2);
  HTMLInputElement.prototype.click=click;
  player.currentTime=2.2;
  await wait(()=>document.querySelector('.verse.lit .lyricWord')?.left<100);
  check(aoiLyrics.clip(2,1.5,2).lines.length===2,'clip range');
  document.querySelector('.bookDelay button:last-child').click();
  check(aoiLyrics.clip(2,1,1).at===1900,'offset');
  $$('.verse')[2].click();await wait(()=>player.currentTime>=10.099);
  check(player.currentTime<11,'seek');
  $$('.verse')[1].dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
  await wait(()=>player.currentTime>5&&player.currentTime<5.7);
  key('Space');await sleep(310);key('Space');
  await wait(()=>$$('.lyricWord').length===4);
  check(!player.paused,'tap paused');
  document.querySelector('.bookTop .icon').click();await sleep(450);
  check($('immersion').open&&$$('#immersion .verse').length===4,'cinema');
  $('immersion').close();await sleep(350);pick(b,true);await sleep(550);
  pick(a,true);await wait(()=>ready&&!player.paused);key('KeyL');
  await wait(()=>$$('.lyricWord').length===4);
  check(aoiLyrics.clip(5,1,3).at===4900,'cached delay');
  $('songbook').close();await sleep(200);$('momentsOpen').click();document.querySelector('[data-pane=clips]').click();
  check(!$('lyricClipOption').hidden,'clip lyrics visible');
  $('clipLyrics').checked=true;$('clipSeconds').value=5;aoiClipAt(1);
  $('makeClip').click();await wait(()=>!$('makeClip').hidden);
  check(!$('clipFolder').hidden,'clip failed');
  $('resonance').close();await sleep(350);key('KeyL');
  for(let i=0;i<60;i++){pick(i%2?a:b,true);await sleep(18)}
  await wait(()=>ready&&!player.paused&&$$('.lyricWord').length===4);
  check(!errors.length,errors.join(', '));
  await log(['pass',rows.length,'timing, TTML, tap, cache, seek, clip, full screen, 60 switches',errors],true)
 }catch(e){await log(['failed',String(e),e.stack?.slice(0,200),errors.slice(0,3)],true)}
})();

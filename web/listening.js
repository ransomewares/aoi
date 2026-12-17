'use strict';
(()=>{
 const enabled=$('discordOn');
 let status='idle',timer=0,lastSent='';
 enabled.checked=localStorage.aoiDiscord==='on';
 function render(){
  const inactive=!current||player.paused||!ready;
  $('discordTitle').textContent=current?.title||'aoi';
  $('discordArtist').textContent=current?.artist||'osu!';
  $('discordState').textContent=tr(!enabled.checked?'Статус выключен':inactive?'Включи трек, чтобы показать статус':
   status==='live'?'Статус отправлен в Discord':status==='waiting'?'Нет соединения. Открой Discord на компьютере.':'Подключаюсь к Discord…');
  $('discordState').classList.toggle('live',enabled.checked&&!inactive&&status==='live')
 }
 function send(track){
  window.__TAURI__.core.invoke('discord',{track}).catch(()=>{status='waiting';render()})
 }
 function update(){
  clearTimeout(timer);
  render();
  if(!enabled.checked||player.paused||!ready||!current){
   if(lastSent){send(null);lastSent='';status='idle'}
   return
  }
  timer=setTimeout(()=>{
   if(!enabled.checked||player.paused||!ready||!current)return;
   const speed=player.playbackRate,clock=Math.floor(Date.now()/1000);
   const start=clock-Math.round(player.currentTime/speed);
   const end=Number.isFinite(player.duration)?start+Math.round(player.duration/speed):0;
   const mode=fx.on&&fx.mode!=='Оригинал'?tr(fx.mode)+' · '+Number(speed.toFixed(2))+'×':'aoi';
   const track={title:current.title,artist:current.artist,setId:current.setId||0,mode,start,end,english:language==='en'};
   const signature=JSON.stringify(track);
   if(lastSent!==signature){send(track);lastSent=signature}
  },800)
 }
 enabled.onchange=()=>{localStorage.aoiDiscord=enabled.checked?'on':'off';update()};
 window.__TAURI__.event.listen('discord-status',e=>{status=e.payload;render()});
 for(const name of ['playing','pause','seeked','ratechange','ended','emptied','error'])onMedia(name,update);
 for(const name of ['aoi-track','aoi-handoff','aoi-language','aoi-sound'])window.addEventListener(name,update);
 window.addEventListener('pagehide',()=>{clearTimeout(timer);if(lastSent)send(null)});
 // A reloaded webview may still have the native worker from the previous page.
 send(null);update()
})();

(()=>{
 const panel=$('immersion'),art=$('cinemaArt'),seek=$('cinemaSeek'),canvas=$('cinemaWave');
 let idle=0,frame=0,last=0;
 function wake(){
  clearTimeout(idle);
  panel.classList.remove('quiet');
  if(panel.open&&!player.paused)idle=setTimeout(()=>{
   if(panel.open&&!panel.matches(':has(button:focus-visible,input:focus-visible)'))panel.classList.add('quiet')
  },3150)
 }
 function cover(){
  if(!panel.open)return;
  const old=art.firstElementChild;
  if(image.hidden||!image.naturalWidth){art.replaceChildren();return}
  if(old?.src===image.src)return;
  const next=image.cloneNode(false);
  next.removeAttribute('id');next.alt='';next.draggable=false;
  for(const prev of [...art.children])if(prev!==old)prev.remove();
  art.prepend(next);
  const fade=old&&motion(old,[{opacity:1},{opacity:0}],Math.max(510,artFadeUntil-performance.now()));
  if(fade)fade.onfinish=fade.oncancel=()=>old.remove();
  else old?.remove()
 }
 function timeline(){
  if(!panel.open)return;
  const time=player.currentTime||0,duration=Number.isFinite(player.duration)?player.duration:0;
  const v=duration?time/duration:0;
  seek.value=Math.round(v*10000);seek.disabled=!duration;
  const a=clock(time),b=duration?clock(duration):'–:––';
  if($('cinemaTime').textContent!==a)$('cinemaTime').textContent=a;
  if($('cinemaEnd').textContent!==b)$('cinemaEnd').textContent=b;
  const width=canvas.clientWidth,height=canvas.clientHeight,scale=Math.min(devicePixelRatio,2);
  if(!width||!height)return;
  if(canvas.width!==Math.round(width*scale)||canvas.height!==Math.round(height*scale)){
   canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale)
  }
  const c=canvas.getContext('2d');c.setTransform(scale,0,0,scale,0,0);c.clearRect(0,0,width,height);
  const color=getComputedStyle(panel).getPropertyValue('--pink').trim();
  c.fillStyle='#ffffff54';
  if(peaks?.length){
   for(let x=0;x<width;x+=5){
    const h=Math.min(height,Math.max(3,peaks[Math.floor(x/width*peaks.length)]**.78*height));
    c.fillStyle=x<width*v?color:'#ffffff65';c.beginPath();c.roundRect(x,(height-h)/2,3,h,1.5);c.fill()
   }
  }else{
   c.fillRect(0,height/2-1,width,2);c.fillStyle=color;c.fillRect(0,height/2-1,width*v,2)
  }
  c.fillStyle='#fff';c.fillRect(Math.min(width-2,v*width),0,2,height)
 }
 function draw(now){
  if(!panel.open||document.hidden||player.paused||!canMove()){frame=0;return}
  if(now-last>65){last=now;timeline()}
  frame=requestAnimationFrame(draw)
 }
 function refresh(){
  if(!panel.open)return;
  if(!current){panel.close();return}
  $('cinemaTitle').textContent=current.title;$('cinemaArtist').textContent=current.artist;
  $('cinemaPlay').innerHTML=ico(player.paused?'play':'pause');
  panel.classList.toggle('paused',player.paused);
  timeline();wake();if(!frame)frame=requestAnimationFrame(draw)
 }
 function enter(){
  if(!current||document.querySelector('dialog[open]')||document.body.classList.contains('compact'))return;
  panel.showModal();paintLabel();panel.querySelector(':focus')?.blur();refresh();cover();requestWave();
  window.__TAURI__.core.invoke('immersive',{enabled:true}).catch(()=>notify(tr('Не удалось открыть полный экран'),true))
 }
 panel.addEventListener('close',()=>{
  clearTimeout(idle);cancelAnimationFrame(frame);frame=0;art.replaceChildren();refreshWave();
  window.__TAURI__.core.invoke('immersive',{enabled:false}).catch(()=>{});
 });
 panel.addEventListener('pointermove',wake);panel.addEventListener('pointerdown',wake);
 panel.addEventListener('focusin',wake);
 seek.oninput=()=>{if(player.duration)player.currentTime=player.duration*seek.value/10000;timeline()};
 $('immerse').onclick=enter;
 $('cinemaPlay').onclick=toggle;
 $('cinemaNext').onclick=()=>move(1);$('cinemaPrev').onclick=()=>move(-1);
 $('cinemaShare').onclick=()=>openCard(current);
 window.addEventListener('aoi-art',cover);
 window.addEventListener('aoi-track',refresh);
 window.addEventListener('aoi-display',()=>{if(document.body.classList.contains('compact'))panel.close();else refresh()});
 window.addEventListener('resize',timeline);document.addEventListener('visibilitychange',refresh);
 for(const name of ['play','pause','loadedmetadata'])onMedia(name,refresh);
 onMedia('timeupdate',()=>{if(!frame)timeline()});
 document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||!current||document.querySelector('dialog[open]:not(#immersion)'))return;
  if(e.key==='F11'){
   e.preventDefault();e.stopImmediatePropagation();
   if(!e.repeat){if(panel.open)panel.close();else enter()}
   return
  }
  if(e.ctrlKey&&e.shiftKey&&e.code==='KeyC'&&!e.target.matches('input[type=text],textarea')){
   e.preventDefault();if(!e.repeat)openCard(current);return
  }
  if(!panel.open)return;
  wake();
  if(e.code==='KeyM'&&!e.ctrlKey&&!e.altKey){e.preventDefault();if(!e.repeat)e.shiftKey?$('mute').click():window.aoiMoments?.add();return}
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();panel.close();return}
  if(e.code==='Space'){e.preventDefault();if(!e.repeat)toggle()}
  if(e.code==='ArrowUp'||e.code==='ArrowDown'){e.preventDefault();move(e.code==='ArrowUp'?-1:1)}
  if(e.target!==seek&&(e.code==='ArrowLeft'||e.code==='ArrowRight')&&player.duration){
   e.preventDefault();player.currentTime=Math.max(0,Math.min(player.duration,player.currentTime+(e.code==='ArrowLeft'?-5:5)))
  }
 },true)
})();

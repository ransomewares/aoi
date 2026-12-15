'use strict';
async function exportCanvas(canvas,title,copy){
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
 if(!blob)throw Error('PNG');
 if(copy)return navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);
 const url=await new Promise((resolve,reject)=>{
  const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(blob)
 });
 return window.__TAURI__.core.invoke('save_card',{data:url.split(',')[1],title})
}
const openCard=(()=>{
 const sizes={square:[1080,1080],story:[1080,1920],wide:[1920,1080],banner:[1920,640]};
 const modal=$('cardDialog'),canvas=$('socialCanvas'),ctx=canvas.getContext('2d',{alpha:false});
 let shape=Object.hasOwn(sizes,store.cardShape)?store.cardShape:'square',snapshot,revision=0;
 const message=key=>{$('cardMessage').hidden=!key;$('cardMessage').textContent=tr(key)};
 function paint(){
  if(!snapshot)return;
  const [w,h]=sizes[shape],banner=shape==='banner',story=shape==='story',wide=shape==='wide';
  const {title,artist,duration,position,accent,picture,wave}=snapshot;
  canvas.width=w;canvas.height=h;
  const c=ctx,pad=wide||banner?94:72;
  const usable=w-pad*2;
  const font=(size,weight=700)=>{c.font=weight+' '+size+'px "Manrope Variable","Segoe UI",sans-serif'};
  const label=(s,x,y,maxWidth)=>{
   let text=String(s).replace(/\s+/g,' ').trim();
   if(c.measureText(text).width>maxWidth){
    const chars=Array.from(text);let lo=0,hi=chars.length;
    while(lo<hi){
     const n=Math.ceil((lo+hi)/2);
     if(c.measureText(chars.slice(0,n).join('')+'…').width>maxWidth)hi=n-1;else lo=n
    }
    text=chars.slice(0,lo).join('').trimEnd()+'…'
   }
   c.fillText(text,x,y)
  };
  c.fillStyle='#17131e';c.fillRect(0,0,w,h);
  const glow=c.createRadialGradient(w*.7,h*.2,0,w*.7,h*.2,Math.max(w,h)*.8);
  glow.addColorStop(0,accent);glow.addColorStop(1,'#191420');c.fillStyle=glow;c.fillRect(0,0,w,h);
  if(picture){
   const iw=picture.naturalWidth,ih=picture.naturalHeight,scale=Math.max(w/iw,h/ih);
   c.drawImage(picture,(w-iw*scale)/2,(h-ih*scale)*.42,iw*scale,ih*scale)
  }
  const shade=c.createLinearGradient(0,0,0,h);
  shade.addColorStop(0,'#08050e80');shade.addColorStop(.28,'#08050e05');
  shade.addColorStop(.54,'#08050e40');shade.addColorStop(1,'#070611f5');
  c.fillStyle=shade;c.fillRect(0,0,w,h);
  const tint=c.createRadialGradient(0,h,0,0,h,w*.85);
  tint.addColorStop(0,'#0e0716b0');tint.addColorStop(1,'#0e071600');
  c.fillStyle=tint;c.fillRect(0,0,w,h);
  const top=banner?78:story?162:109;
  c.fillStyle='#fff';font(banner?52:63,830);c.fillText('aoi',pad,top);
  const iconX=pad+c.measureText('aoi').width+18;
  c.fillStyle=accent;
  for(const [i,n] of [15,31,43,23,12].entries()){
   c.beginPath();c.roundRect(iconX+i*10,top-19-n/2,6,n,3);c.fill()
  }
  c.textAlign='right';c.fillStyle='#ffffffe5';font(25,760);
  const tag=position===null?tr('Из медиатеки'):tr('Сейчас играет');
  c.fillText(tag.toUpperCase(),w-pad,top-9);c.textAlign='left';
  const meter=h-(story?191:banner?70:98),by=meter-(banner?66:92);
  let titleSize=banner?82:wide?106:92;
  font(titleSize,820);
  while(titleSize>53&&c.measureText(title).width>usable){titleSize-=3;font(titleSize,820)}
  const lines=[title];
  if(c.measureText(title).width>usable&&!banner){
   const words=title.split(/\s+/);
   let n=1;
   while(n<words.length&&c.measureText(words.slice(0,n+1).join(' ')).width<=usable)n++;
   if(n<words.length)lines.splice(0,1,words.slice(0,n).join(' '),words.slice(n).join(' '))
  }
  c.fillStyle='#fff';
  for(const [i,line] of lines.entries())label(line,pad,by-(banner?55:68)-(lines.length-1-i)*titleSize*1.16,usable);
  font(banner?36:43,570);c.fillStyle='#ffffffd9';label(artist,pad,by,usable);
  const playing=position!==null&&duration>0;
  const x0=pad+(playing?110:0),x1=w-pad-(duration?110:0);
  font(29,660);c.fillStyle='#fff';
  if(playing)c.fillText(clock(position),pad,meter+10);
  if(duration){c.textAlign='right';c.fillText(clock(duration),w-pad,meter+10);c.textAlign='left'}
  const progress=playing?Math.min(1,position/duration):0;
  for(let x=x0;x<x1;x+=8){
   const t=(x-x0)/(x1-x0);
   const amp=wave?.length?Math.pow(wave[Math.floor(t*wave.length)],.8):0;
   const height=wave?Math.max(5,amp*(banner?44:64)):5;
   c.fillStyle=t<progress?accent:'#ffffff86';
   c.beginPath();c.roundRect(x,meter-height/2,5,height,2.5);c.fill()
  }
  if(playing){
   c.fillStyle='#fff';c.beginPath();c.roundRect(x0+(x1-x0)*progress-3,meter-28,6,56,3);c.fill()
  }
  $('cardSize').textContent=w+' × '+h;
  for(const b of $$('[data-card]')){
   b.classList.toggle('chosen',b.dataset.card===shape);
   b.setAttribute('aria-pressed',String(b.dataset.card===shape))
  }
 }
 function disable(value){
  $('saveCard').disabled=$('copyCard').disabled=value;
  for(const b of $$('[data-card]'))b.disabled=value
 }
 for(const b of $$('[data-card]'))b.onclick=()=>{shape=store.cardShape=b.dataset.card;message('');paint()};
 async function save(copy){
  const rev=revision,title=snapshot.title;
  disable(true);message('');
  try{
   await exportCanvas(canvas,title,copy);
   if(rev===revision)message(copy?'Карточка скопирована':'Карточка сохранена в папке Cards')
  }catch{
   if(rev===revision)message(copy?'Не удалось скопировать. Попробуй скачать PNG.':'Не удалось сохранить карточку')
  }finally{if(rev===revision)disable(false)}
 }
 $('saveCard').onclick=()=>save(false);$('copyCard').onclick=()=>save(true);
 modal.addEventListener('close',()=>{revision++;snapshot=null;canvas.width=canvas.height=1});
 return async t=>{
  if(!t||modal.open)return;
  const rev=++revision,active=t===current&&ready;
  const duration=(active&&Number.isFinite(player.duration)?player.duration:t.duration||t.seconds)||0;
  snapshot={title:t.title,artist:t.artist,duration,position:active?player.currentTime:null,
   accent:getComputedStyle(document.documentElement).getPropertyValue('--pink').trim(),
   wave:active?peaks:null,picture:null};
  disable(true);message('');paint();modal.showModal();
  if(t.pics.length||t.scanArt){
   const img=new Image();img.crossOrigin='anonymous';img.decoding='async';
   img.src='http://beats.localhost/image/'+version+'/'+t.id+'/'+(artIndex.get(t.id)||0);
   try{await img.decode();if(rev===revision)snapshot.picture=img}catch{}
  }
  if(rev!==revision)return;
  paint();disable(false)
 }
})();

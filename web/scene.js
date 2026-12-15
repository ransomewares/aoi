'use strict';
// A pair of inexpensive colour washes. No full-size copy of the active artwork.
function paintRoom(tint,accent){
 const room=$('roomLight'),next=room.querySelector(':not(.lit)');
 if(tint){
  next.style.backgroundImage='radial-gradient(ellipse 66% 100% at 63% 0,'+tint+',transparent 87%),radial-gradient(ellipse 52% 81% at 16% 2%,'+accent+',transparent 90%)';
  $('immersion').style.setProperty('--wax',accent);
  $('immersion').style.setProperty('--sleeveTint',tint)
 }else{
  $('immersion').style.removeProperty('--wax');$('immersion').style.removeProperty('--sleeveTint')
 }
 for(const layer of room.children)layer.classList.toggle('lit',!!tint&&layer===next)
}
function paintLabel(){
 const ctx=$('cinemaLabel').getContext('2d');
 ctx.clearRect(0,0,256,256);
 if(image.naturalWidth&&!image.hidden)ctx.drawImage($('recordLabel'),0,0)
}
(()=>{
 const panel=$('immersion'),toggle=$('cinemaMode');
 function set(enabled){
  panel.classList.toggle('analog',enabled);
  toggle.setAttribute('aria-pressed',String(enabled))
 }
 const waves=$('loader').querySelector('.ribbons').cloneNode(true);
 waves.classList.add('vinylLight');waves.setAttribute('aria-hidden','true');panel.prepend(waves);
 set(read('vinylScene',false));
 toggle.onclick=()=>{
  const enabled=!panel.classList.contains('analog');
  set(enabled);write('vinylScene',enabled);
  motion($('turntable'),[{opacity:.4,translate:'0 7px'},{opacity:1,translate:'0'}],310)
 }
})();

// The crop is local to this profile and this particular background. The image
// shown by the viewer, exported file and thumbnails always keep their full size.
const frameArt=(()=>{
 const box=$('artBox'),badge=$('dimensions');
 let frames=read('framing',{}),key='',details='',drag=null,suppress=false;
 const limit=n=>Math.min(100,Math.max(0,n));
 function paint(pos){
  if(pos)image.style.setProperty('--crop',pos[0]+'% '+pos[1]+'%');
  else image.style.removeProperty('--crop');
  const fit=document.documentElement.dataset.shape==='fit';
  badge.textContent=!fit&&pos?'↺  '+tr('Вернуть кадр'):details;
  badge.title=fit?tr('Развернуть фон'):tr('Перетащи фон, чтобы сдвинуть кадр');
  image.title=badge.title
 }
 function save(pos){
  delete frames[key];
  if(pos)frames[key]=pos;
  write('framing',frames);paint(pos)
 }
 function start(){
  if(!key||image.hidden||badge.hidden||document.documentElement.dataset.shape==='fit')return;
  const w=image.clientWidth,h=image.clientHeight;
  const scale=Math.max(w/image.naturalWidth,h/image.naturalHeight);
  const x=image.naturalWidth*scale-w,y=image.naturalHeight*scale-h;
  if(x<2&&y<2)return;
  const origin=frames[key]||getComputedStyle(image).objectPosition.split(' ').map(parseFloat);
  return {x,y,origin}
 }
 box.addEventListener('pointerdown',e=>{
  if(e.target!==image||!e.isPrimary||e.button!==0)return;
  suppress=false;
  const dims=start();if(!dims)return;
  drag={...dims,id:e.pointerId,x0:e.clientX,y0:e.clientY,node:image};
  image.setPointerCapture(e.pointerId)
 });
 box.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId||drag.node!==image)return;
  const dx=e.clientX-drag.x0,dy=e.clientY-drag.y0;
  if(!drag.pos&&Math.hypot(dx,dy)<5)return;
  const {x,y,origin:[a,b]}=drag;
  drag.pos=[x>1?limit(a-dx*100/x):a,y>1?limit(b-dy*100/y):b].map(Math.round);
  box.classList.add('adjusting');paint(drag.pos)
 });
 function end(e){
  if(!drag||drag.id!==e.pointerId)return;
  box.classList.remove('adjusting');
  if(drag.node===image&&drag.pos){
   if(e.type==='pointerup'){
    save(drag.pos);suppress=true;setTimeout(()=>suppress=false,0)
   }else paint(frames[key])
  }
  drag=null
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])box.addEventListener(type,end);
 box.addEventListener('click',e=>{if(suppress&&e.target===image){e.stopImmediatePropagation();suppress=false}},true);
 badge.onclick=()=>frames[key]&&document.documentElement.dataset.shape!=='fit'?save(null):image.click();
 badge.addEventListener('keydown',e=>{
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
  const d=start();if(!d)return;
  e.stopPropagation();e.preventDefault();
  const [a,b]=d.origin;
  const step=e.shiftKey?1:5;
  save([limit(a+(e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0)),limit(b+(e.key==='ArrowDown'?step:e.key==='ArrowUp'?-step:0))])
 });
 window.addEventListener('aoi-account-in',()=>{frames=read('framing',{});if(key)paint(frames[key])});
 for(const type of ['aoi-display','aoi-language'])window.addEventListener(type,()=>{if(key&&!badge.hidden)paint(frames[key])});
 return (t,p,ext)=>{
  drag=null;box.classList.remove('adjusting');
  key=t.key+'/'+p;details=image.naturalWidth+' × '+image.naturalHeight+'  ·  '+ext.toUpperCase();
  paint(frames[key])
 }
})();

'use strict';
const opening=(()=>{
 const loader=$('loader'),settings=$('launchSettings'),sample=$('introSample'),preview=$('introPreview');
 const buttons={brand:$('introBrand'),cover:$('introCover'),file:$('introFile'),off:$('introOff')};
 const notes={
  brand:'Заставка в цвет темы. Нажми на превью, чтобы посмотреть.',
  cover:'Сохранён этот фон трека. Он останется при смене песни.',
  file:'Картинка сохранена только на этом компьютере.',
  off:'Без заставки. При загрузке будет виден только прогресс.'
 };
 let mode=localStorage.aoiOpening==='off'?'off':'brand',picture='',saving=false,leaving;
 // Generate the mesh once. Only the two groups move during startup.
 const scene=loader.querySelector('.introScene');
 for(const side of ['dawn','dusk']){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 640 440');svg.setAttribute('preserveAspectRatio','none');
  svg.classList.add(side);
  for(let i=0;i<27;i++){
   const k=i/26,y=side==='dawn'?1:-1;
   const line=document.createElementNS(svg.namespaceURI,'path');
   line.setAttribute('d','M-30 '+(215+y*(98-174*k))+' C160 '+(212+y*(-242+197*k))+' 186 '+(206+y*(213-203*k))+' 336 '+(210+y*(22-42*k))+' S538 '+(204-y*(82-91*k))+' 650 210');
   line.setAttribute('opacity',.14+.66*k*k);svg.append(line)
  }
  scene.querySelector('.ribbons').append(svg)
 }
 function display(next,blob){
  const prev=picture;
  picture=blob?URL.createObjectURL(blob):'';mode=next;
  for(const node of [loader,sample,preview]){
   node.classList.toggle('illustrated',!!picture);
   node.classList.toggle('noIntro',mode==='off');
   node.style.setProperty('--backdrop',picture?'url("'+picture+'")':'none')
  }
  if(prev)URL.revokeObjectURL(prev);
  if(settings.open)controls()
 }
 function controls(){
  for(const [key,b] of Object.entries(buttons)){
   b.classList.toggle('chosen',key===mode);b.setAttribute('aria-pressed',String(key===mode));
   b.disabled=saving||key==='cover'&&(!image.naturalWidth||image.hidden)
  }
  sample.disabled=mode==='off'||saving;
  $('introNote').textContent=tr(notes[mode])
 }
 // A single, downscaled local copy survives a moved or deleted source map.
 async function artwork(value){
  const db=await new Promise((resolve,reject)=>{
   const open=indexedDB.open('aoi-appearance',1);
   open.onupgradeneeded=()=>open.result.createObjectStore('pictures');
   open.onsuccess=()=>resolve(open.result);open.onerror=()=>reject(open.error)
  });
  try{
   return await new Promise((resolve,reject)=>{
    const tx=db.transaction('pictures',value===undefined?'readonly':'readwrite'),pics=tx.objectStore('pictures');
    const req=value===undefined?pics.get('intro'):value?pics.put(value,'intro'):pics.delete('intro');
    tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error)
   })
  }finally{db.close()}
 }
 function shrink(source){
  const w=source.naturalWidth||source.width,h=source.naturalHeight||source.height;
  const scale=Math.min(1,1920/w,1200/h);
  const c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale));
  const ctx=c.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(source,0,0,c.width,c.height);
  return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(new Error()),'image/webp',.9))
 }
 let generation=0;
 async function change(next,file){
  if(saving)return;
  generation++;saving=true;controls();
  let blob,error,bitmap;
  try{
   if(file){
    if(file.size>20*1024*1024||!/^image\/(jpeg|png|webp)$/.test(file.type))throw new Error();
    bitmap=await createImageBitmap(file);
    blob=await shrink(bitmap)
   }else if(next==='cover')blob=await shrink(image);
   if(blob||localStorage.aoiOpening==='art')await artwork(blob?{mode:next,blob}:null);
   localStorage.aoiOpening=blob?'art':next;
   display(next,blob)
  }catch{error=file&&!bitmap?'Выбери JPG, PNG или WebP до 20 МБ.':'Не удалось сохранить заставку.'}
  finally{
   bitmap?.close();saving=false;controls();
   if(error)$('introNote').textContent=tr(error)
  }
 }
 display(mode);
 if(localStorage.aoiOpening==='art')artwork().then(data=>{
  if(!generation&&data?.blob instanceof Blob&&['file','cover'].includes(data.mode))display(data.mode,data.blob)
 }).catch(()=>{});
 function mount(node){
  node.querySelector('.introScene')?.remove();
  node.prepend(scene.cloneNode(true))
 }
 on('launchOpen',()=>{mount(sample);controls();settings.showModal()});
 on('introSample',()=>{mount(preview);preview.showModal()});
 preview.onclick=()=>preview.close();
 for(const node of [settings,preview])node.addEventListener('close',()=>!node.open&&(node===settings?sample:node).querySelector('.introScene')?.remove());
 on('introBrand',()=>change('brand'));on('introOff',()=>change('off'));
 on('introCover',()=>change('cover'));
 on('introFile',()=>$('introInput').click());
 $('introInput').onchange=e=>{
  const file=e.target.files[0];e.target.value='';
  if(file)change('file',file)
 };
 function show(){
  leaving?.cancel();leaving=null;loader.hidden=false;
  loader.classList.remove('departing','loadError');
  loader.classList.toggle('quickLoad',!document.body.classList.contains('boot'))
 }
 return {
  start(){
   show();loader.classList.add('scanning');$('progress').style.width='0%';$('progress').parentElement.hidden=false
  },
  update(n,total){
   if(!(total>0&&n>=0))return;
   loader.classList.remove('scanning');
   $('progress').style.width=Math.min(100,n*100/total)+'%';
   $('loadText').textContent=fmt(n)+tr(' из ')+fmt(total)+tr(' папок и наборов')
  },
  error(){show();loader.classList.add('loadError')},
  finish(){
   loader.classList.add('departing');
   const fade=mode!=='off'&&!loader.classList.contains('quickLoad')&&motion(loader,[{opacity:1},{opacity:0}],320);
   if(!fade){loader.hidden=true;return}
   leaving=fade;
   fade.oncancel=fade.onfinish=()=>{if(leaving===fade){loader.hidden=true;leaving=null}}
  }
 }
})();

'use strict';
(()=>{
 const screen=$('clipScreen'),form=$('clipForm'),start=$('clipStart'),length=$('clipSeconds'),status=$('clipStatus');
 const sizes={'9:16':[720,1280],'16:9':[1280,720],'1:1':[960,960],'21:9':[1344,576]};
 const controls=['clipStyle','clipAspect','clipFx','clipBrand','clipSeconds','clipLyrics'];
 const visible=()=>$('resonance').open&&!$('clips').hidden;
 const art=()=>image.complete&&image.naturalWidth&&!image.hidden?image:null;
 let job=null,frame=0,last=0;
 function settings(){
  const [width,height]=sizes[$('clipAspect').value],mix=$('clipFx').checked&&fx.on?fx:baseSound;
  const color=getComputedStyle(document.documentElement).getPropertyValue('--pink').trim();
  const mode=mix.mode==='Оригинал'?'':mix.mode==='Вручную'?(mix.speed/100).toFixed(2)+'×':mix.mode;
  return {width,height,style:$('clipStyle').value,seconds:+length.value,brand:$('clipBrand').checked,
    lyric:$('clipLyrics').checked?window.aoiLyrics?.clip(+start.value,mix.speed/100,+length.value):null,
    title:current?.title||'',artist:current?.artist||'',color,tag:[mode,current?.bpm?current.bpm+' BPM':''].filter(Boolean).join('   ·   '),mix:{...mix,bitrate:320}}
 }
 function show(s){status.textContent=s;status.title=s}
 function preview(offset){
  cancelAnimationFrame(frame);
  if(!visible()||job)return;
  const ratio=$('clipFx').checked&&fx.on?fx.speed/100:1;
  const duration=ready&&Number.isFinite(player.duration)?player.duration:0;
  length.max=Math.max(5,Math.min(30,Math.floor(duration/ratio)));
  start.max=Math.max(0,duration-ratio*Number(length.value));
  if(Number.isFinite(offset))start.value=offset;
  $('clipTime').textContent=clock(+start.value)+'.'+Math.floor((+start.value*10)%10);
  $('clipLength').textContent=clock(+length.value);bar('clipStart');bar('clipSeconds');
  const short=duration/ratio<5;
  $('makeClip').disabled=short;
  if($('clipFolder').hidden)show(short?say('Нужно хотя бы 5 секунд звука','At least 5 seconds required'):say('Локально · Мои файлы / Clips','Local export · My files / Clips'));
  const opts=settings(),src=art();
  screen.width=opts.width/2;screen.height=opts.height/2;
  const draw=clipScene(screen,src?{get width(){return src.naturalWidth},get height(){return src.naturalHeight},source:src}:null,opts);
  const bins=Array.from({length:64},(_,i)=>peaks?.[Math.floor((+start.value+i/64*opts.seconds*ratio)/duration*peaks.length)]??(.3+.45*Math.sin(i*1.7)**2));
  const began=performance.now();
  function animate(now){
   if(!visible()||job||document.hidden)return;
   const at=((now-began)/1000)%opts.seconds;
   if(now-last>65||now===began){last=now;draw(at,bins[Math.floor(at/opts.seconds*64)],bins)}
   if(canMove())frame=requestAnimationFrame(animate)
  }
  animate(began)
 }
 for(const id of controls){
  const node=$(id),key='aoi.'+id;
  if(id!=='clipLyrics'&&store[key]!=null){
   if(node.type==='checkbox')node.checked=read(key,true);
   else if(node.type==='range'||[...node.options].some(o=>o.value===store[key]))node.value=store[key]
  }
  node.onchange=()=>{if(id!=='clipLyrics')store[key]=node.type==='checkbox'?node.checked:node.value;preview()}
 }
 start.oninput=length.oninput=()=>preview();
 on('clipHere',()=>preview(player.currentTime));
 on('clipFolder',()=>post('show'));
 function busy(active){
  form.disabled=active;$('makeClip').hidden=active;$('stopClip').hidden=!active;$('stopClip').disabled=false
 }
 function finish(task,name,reason){
  if(task!==job)return;
  task.worker?.terminate();clearTimeout(task.timeout);job=null;busy(false);preview();
  if(name){$('clipFolder').hidden=false;show('Clips / '+name);notify(say('Клип сохранён','Clip saved')+' · '+name,false,true)}
  else if(reason){show(say('Не удалось создать клип','Clip export failed'));status.title=String(reason);notify(status.textContent,true)}
 }
 on('stopClip',()=>{if(job&&!job.writing)finish(job)});
 on('makeClip',async()=>{
  if(job||!ready||!current?.hasAudio)return;
  const task=job={},opts=settings(),invoke=window.__TAURI__.core.invoke;
  const req={version,id:current.id,seconds:opts.seconds,start:+start.value,mix:opts.mix};
  busy(true);$('clipFolder').hidden=true;show(say('Обработка звука…','Processing audio…'));
  try{
   const src=art(),bitmap=src?await createImageBitmap(src,{resizeWidth:Math.min(1920,src.naturalWidth)}):null;
   const pcm=await invoke('clip_audio',req);
   if(task!==job){bitmap?.close();return}
   const worker=task.worker=new Worker('clip-worker.js');
   const timeout=()=>{clearTimeout(task.timeout);task.timeout=setTimeout(()=>finish(task,null,'Timeout'),90000)};
   timeout();
   worker.onerror=e=>{e.preventDefault();finish(task,null,e.message)};
   worker.onmessage=async({data})=>{
    if(task!==job)return;
    if(data.error)return finish(task,null,data.error);
    if(!data.buffer){timeout();show(say('Сборка клипа · ','Rendering · ')+data.progress+'%');return}
    task.writing=true;$('stopClip').disabled=true;show(say('Сохранение…','Saving…'));clearTimeout(task.timeout);
    try{finish(task,await invoke('save_clip',new Uint8Array(data.buffer)))}catch(e){finish(task,null,e)}
   };
   worker.postMessage({settings:opts,art:bitmap,pcm},bitmap?[bitmap,pcm]:[pcm])
  }catch(e){finish(task,null,e)}
 });
 window.aoiClipAt=preview;
 window.addEventListener('aoi-pane',()=>preview(player.currentTime));
 for(const name of ['aoi-art','aoi-language','aoi-sound'])window.addEventListener(name,()=>preview());
 onMedia('loadedmetadata',()=>preview(player.currentTime));
 document.addEventListener('visibilitychange',()=>preview())
})();

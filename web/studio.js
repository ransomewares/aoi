'use strict';
const baseSound={speed:100,pitch:0,lock:true,room:0,echo:0,pan:0,width:100,preamp:0,curve:Array(10).fill(0),mode:'Оригинал',eq:'Ровный',on:true};
const rates={
 'Оригинал':[100,true,0,0], 'Speed Up':[125,false,0,0], 'Nightcore':[150,false,0,0],
 'Daycore':[75,false,0,0], 'Daybreak':[88,false,17,5], 'Slowed + Reverb':[82,false,32,8],
 'Double Time':[150,true,0,0], 'Half Time':[75,true,0,0]
};
// Each speed preset keeps its own visual cue in both languages.
const presetGlyphs={
 'Оригинал':'M22 12a10 10 0 11-20 0 10 10 0 0120 0 M15 12a3 3 0 11-6 0 3 3 0 016 0 M6 12a6 6 0 016-6',
 'Speed Up':'M4 6l6 6-6 6M13 6l6 6-6 6',
 'Nightcore':'M20 14A9 9 0 1110 3a8 8 0 0010 11ZM17 2v7M13.5 5.5h7',
 'Daycore':'M3 14h18M5 18h14M9 22h6M7 14a5 5 0 0110 0M12 2v3M5 5l1.5 1.5M19 5l-1.5 1.5',
 'Daybreak':'M2 17h20M6 17a6 6 0 0112 0M12 2v5M9 5l3-3 3 3M5 9 3 7M19 9l2-2M6 21h12',
 'Slowed + Reverb':'M2 7q2.5-3 5 0t5 0 5 0 5 0M2 12q2.5-3 5 0t5 0 5 0 5 0M2 17q2.5-3 5 0t5 0 5 0 5 0',
 'Double Time':'M4 17L9 5M10 19l5-12M16 19l5-12',
 'Half Time':'M22 12a10 10 0 11-20 0 10 10 0 0120 0M12 2v10H2M7 5l-2 2M10 7l-4 4'
};
const curves={
 'Ровный':Array(10).fill(0),
 'Бас':[6,5,4,1,0,0,0,0,0,0],
 'Вокал':[-3,-2,-1,0,2,4,4,2,0,-1],
 'Электро':[4,5,2,-1,-2,0,2,3,4,3],
 'Рок':[4,3,2,0,-2,-1,2,4,4,3],
 'Lo-fi':[-1,2,3,2,1,-1,-2,-4,-8,-11],
 'Свой':JSON.parse(store.myCurve||'[0,0,0,0,0,0,0,0,0,0]')
};
const freq=[31,62,125,250,500,1000,2000,4000,8000,16000];
function loadSound(key){
 try{
  const sound=JSON.parse(store[key]||'null');
  if(sound&&Array.isArray(sound.curve)&&sound.curve.length===10)return {...baseSound,...sound}
 }catch{}
 return null
}
let fx=loadSound('audioFX')||structuredClone(baseSound),soundKey='',beforeEditing=null;
// Capture the target once. Presets in the download dialog never touch playback.
function prepareMix(target){
 const t=target.track;
 $('exportSound').hidden=!t.hasAudio;
 const sound=t.key===current?.key?fx:loadSound('trackSound.'+t.key)||loadSound('audioFX')||baseSound;
 target.sound=structuredClone(sound);
 const custom=sound.on&&(sound.speed!==100||sound.pitch||sound.preamp||sound.curve.some(Boolean)||sound.room||sound.echo||sound.pan||sound.width!==100);
 const label=custom?tr('Мой звук')+(rates[sound.mode]&&sound.mode!=='Оригинал'?' · '+sound.mode:''):tr('Выбери эффект');
 const preset=$('mixPreset');
 preset.replaceChildren(new Option(label,custom?'mine':''));
 preset.options[0].disabled=!custom;
 for(const name of Object.keys(rates).slice(1))preset.add(new Option(name,name));
 preset.selectedIndex=0;
 const bitrates=[128,192,256,320];
 $('mixRate').replaceChildren(...bitrates.map(n=>new Option(n+tr(' кбит/с'),n)));
 $('mixRate').value=bitrates.includes(+store.exportRate)?store.exportRate:'320';
 configureMix(false)
}
function configureMix(enabled){
 if(!download)return;
 download.withFx=enabled;
 $('mixOptions').hidden=!enabled;
 for(const b of [$('exportOriginal'),$('exportFx')]){
  const active=enabled===(b.id==='exportFx');
  b.classList.toggle('chosen',active);b.setAttribute('aria-pressed',String(active))
 }
 const key=$('mixPreset').value;
 let sound=null;
 if(key==='mine')sound=download.sound;
 else if(key){
  const [speed,lock,room,echo]=rates[key];
  sound={...baseSound,speed,lock,room,echo}
 }
 const bitrate=Number($('mixRate').value);
 download.mix=sound?{...sound,bitrate}:null;
 const t=download.track;
 const duration=t.duration||t.seconds||0;
 let detail=tr('Выбери эффект для копии'),size='';
 if(sound){
  const {speed,pitch,lock,room,echo,pan,width,preamp,curve}=sound;
  const parts=[(speed/100).toFixed(2)+'×'];
  const shift=pitch+(lock?0:12*Math.log2(speed/100));
  if(Math.abs(shift)>.01)parts.push((shift>0?'+':'')+Number(shift.toFixed(1))+tr(' пт'));
  if(preamp||curve.some(Boolean))parts.push('EQ');
  if(room)parts.push('Reverb');
  if(echo)parts.push(tr('Эхо'));
  if(pan||width!==100)parts.push('Stereo');
  detail=parts.join(' · ');
  const length=duration*100/speed;
  if(length)size='≈ '+clock(length)+' · '+(length*bitrate/8000).toFixed(1)+tr(' МБ')
 }
 setText('mixSound',detail);setText('mixSize',size);
 downloadButtons()
}
on('exportOriginal',()=>configureMix(false));
on('exportFx',()=>configureMix(true));
$('mixPreset').onchange=()=>configureMix(true);
$('mixRate').onchange=()=>{
 configureMix(true);
 try{store.exportRate=$('mixRate').value}catch{}
};
function selectSound(t){
 beforeEditing=null;
 const key='trackSound.'+t.key;
 const saved=loadSound(key);
 const reload=!!soundKey||!!saved||window.aoiSharedSound;
 window.aoiSharedSound=false;
 soundKey=saved?key:'';
 $('trackOnly').checked=!!saved;
 $('trackOnly').disabled=!t.hasAudio;
 setText('memoryTitle',t.artist+' — '+t.title);
 if(reload){
  fx=saved||loadSound('audioFX')||structuredClone(baseSound);
  updateStudio(false)
 }
}
$('trackOnly').onchange=()=>{
 if(!current)return;
 if($('trackOnly').checked){
  if(beforeEditing){
   write('audioFX',beforeEditing);
   beforeEditing=null
  }
  soundKey='trackSound.'+current.key;
  updateStudio()
 }else{
  if(soundKey)localStorage.removeItem(storageKey(soundKey));
  selectSound(current)
 }
};
let graph,idleAudio=0,mixer;
const channels=new Map();
function parkAudio(){
 clearTimeout(idleAudio);
 idleAudio=setTimeout(()=>{
  if(graph&&player.paused&&graph.c.state==='running')graph.c.suspend().catch(()=>{})
 },1200)
}
onMedia('pause',parkAudio);
onMedia('emptied',parkAudio);
onMedia('error',parkAudio);
onMedia('play',()=>{
 clearTimeout(idleAudio);
 if(graph&&graph.c.state==='suspended')graph.c.resume().catch(()=>{})
});
function channelFor(deck){
  if(channels.has(deck))return channels.get(deck);
  const c=mixer?.c||new AudioContext({latencyHint:'playback'});
  const level=c.createGain(),fade=c.createGain();
  c.createMediaElementSource(deck).connect(level);
  const src=level,dryPitch=c.createGain(),wetPitch=c.createGain(),amp=c.createGain();
  dryPitch.gain.value=1;wetPitch.gain.value=0;
  src.connect(dryPitch).connect(amp);wetPitch.connect(amp);
  let prev=amp;
  const filters=freq.map((hz,i)=>{
   const f=c.createBiquadFilter();f.frequency.value=hz;f.type=i===0?'lowshelf':i===9?'highshelf':'peaking';f.Q.value=1.36;prev.connect(f);prev=f;return f
  });
  const matrix=c.createGain();matrix.channelCountMode='explicit';matrix.channelCount=2;prev.connect(matrix);
  const split=c.createChannelSplitter(2),join=c.createChannelMerger(2);matrix.connect(split);
  const stereo=[0,1,2,3].map(i=>{const gain=c.createGain();split.connect(gain,i>>1);gain.connect(join,0,i%2);return gain});
  const pan=c.createStereoPanner(),sum=c.createGain();join.connect(pan).connect(sum);
  if(!mixer){
  const limiter=c.createDynamicsCompressor();limiter.threshold.value=-2;limiter.knee.value=1;limiter.ratio.value=18;limiter.attack.value=.003;limiter.release.value=.13;
  const analyser=c.createAnalyser();analyser.fftSize=2048;analyser.smoothingTimeConstant=.8;
  limiter.connect(analyser).connect(c.destination);
  mixer={c,limiter,analyser,data:new Uint8Array(analyser.frequencyBinCount)}
  }
  sum.connect(fade).connect(mixer.limiter);
  const instance={...mixer,src,dryPitch,wetPitch,amp,filters,pan,stereo,sum,level,fade,attempt:0,lastShift:0};
  channels.set(deck,instance);return instance
}
function startAudio(){
 clearTimeout(idleAudio);
 if(!graph){
  graph=channelFor(player);audioSettings();drawSpectrum()
 }
 if(graph.c.state==='suspended')graph.c.resume().catch(()=>{});
}
function target(param,value){param.setTargetAtTime(value,graph.c.currentTime,.017)}
// Allocate the impulse response and feedback loop only when the listener uses them.
function sendEffect(key,amount,graph){
 const {c,pan,sum}=graph;
 let branch=graph[key];
 if(!branch){
  if(!amount)return;
  const wet=c.createGain();wet.gain.value=0;
  let node,feed;
  if(key==='room'){
   node=c.createConvolver();
   const ir=c.createBuffer(2,Math.floor(c.sampleRate*2.35),c.sampleRate);
   for(let i=0;i<2;i++){
    const buf=ir.getChannelData(i);
    for(let n=0;n<buf.length;n++)buf[n]=(Math.random()*2-1)*Math.pow(1-n/buf.length,3.8)
   }
   node.buffer=ir
  }else{
   node=c.createDelay(1);node.delayTime.value=.285;
   feed=c.createGain();feed.gain.value=.29;node.connect(feed).connect(node)
  }
  pan.connect(node).connect(wet).connect(sum);
  branch=graph[key]={node,feed,wet}
 }
 if(branch.amount===amount)return;
 clearTimeout(branch.cleanup);branch.amount=amount;target(branch.wet.gain,amount/100);
 if(!amount)branch.cleanup=setTimeout(()=>{
  pan.disconnect(branch.node);branch.node.disconnect();branch.feed?.disconnect();
  branch.wet.disconnect();graph[key]=null
 },130)
}
async function shift(pitch,graph){
 const job=++graph.attempt;
 if(!graph.stretch&&pitch&&!graph.workletLoading){
  graph.workletLoading=true;
  try{
   graph.stretch=await Promise.race([SignalsmithStretch(graph.c,{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,channelCountMode:'explicit'}),new Promise((_,no)=>setTimeout(()=>no(Error('timeout')),6000))]);
   graph.src.connect(graph.stretch);graph.stretch.connect(graph.wetPitch);
   await graph.stretch.start();
  }catch(e){if(graph!==channels.get(player))return;fx.pitch=0;updateStudio();notify(tr('Не удалось запустить независимую смену тона. Скорость и другие эффекты работают.'),true)}
  finally{graph.workletLoading=false}
  if(graph===channels.get(player))return shift(fx.on?fx.pitch:0,graph);
  if(graph.stretch)return shift(pitch,graph);
  return
 }
 if(!graph.stretch)return;
 if(graph.lastShift!==pitch){
  await graph.stretch.schedule({active:true,semitones:pitch});
  graph.lastShift=pitch;
 }
 if(job!==graph.attempt)return;
 target(graph.dryPitch.gain,pitch?0:1);target(graph.wetPitch.gain,pitch?1:0)
}
function syncRate(){
 const f=fx.on?fx:baseSound;
 player.preservesPitch=f.lock;player.defaultPlaybackRate=f.speed/100;player.playbackRate=f.speed/100;
 if(current?.bpm>0)$('bpm').textContent=Math.round(current.bpm*f.speed/100)+' BPM';
}
function audioSettings(){
 syncRate();
 if(!graph)return;
 applyChannel(graph,fx.on?fx:baseSound)
}
function applyChannel(g,f){
 g.filters.forEach((v,i)=>target(v.gain,f.curve[i]));
 target(g.amp.gain,Math.pow(10,f.preamp/20));
 sendEffect('room',f.room,g);sendEffect('echo',f.echo,g);target(g.pan.pan,f.pan/100);
 const w=f.width/100;
 g.stereo.forEach((v,i)=>target(v.gain, (i===0||i===3?1+w:1-w)*.5));
 shift(f.pitch,g)
}
function drawSpectrum(){
 const c=$('spectrum'),pen=c.getContext('2d',{willReadFrequently:true});
 const heights=new Float32Array(7);
 let last=0,raf=0,ink='';
 function refresh(){
  cancelAnimationFrame(raf);raf=0;
  const active=canMove()&&!c.hidden&&!player.paused&&!document.body.classList.contains('compact')&&!document.querySelector('dialog[open]');
  c.classList.toggle('live',active);
  if(active){last=0;ink=getComputedStyle(c).color;raf=requestAnimationFrame(frame)}
  else pen.clearRect(0,0,c.width,c.height)
 }
 onMedia('play',refresh);onMedia('pause',refresh);
 document.addEventListener('visibilitychange',refresh);
 window.addEventListener('aoi-display',refresh);
 const dialogs=new MutationObserver(refresh);
 for(const dialog of document.querySelectorAll('dialog'))dialogs.observe(dialog,{attributeFilter:['open']});
 function frame(now){
  raf=requestAnimationFrame(frame);
  const elapsed=now-last;
  if(elapsed<1000/75)return;
  const blend=last?1-Math.exp(-elapsed/42):1;
  last=now;pen.clearRect(0,0,c.width,c.height);
  const a=graph.data;graph.analyser.getByteFrequencyData(a);
  pen.fillStyle=ink;
  for(let n=0;n<7;n++){
   const v=a[2<<n]||0;
   const peak=Math.min(48,5+(v/255)**1.8*37+9*Math.sin(n*Math.PI/6));
   const h=heights[n]+=(peak-heights[n])*blend;
   pen.beginPath();pen.roundRect(2+n*10,(48-h)/2,7,h,3.5);pen.fill()
  }
 }
 refresh()
}
// The plot interpolates the slider gains. It doesn't sample or alter the audio graph.
function plotBands(){
 const gains=fx.curve.map(v=>120-10*v);
 let path='M0 '+gains[0]+' H50';
 for(let i=1;i<gains.length;i++){
  const x=i*100;
  path+=' C'+x+' '+gains[i-1]+' '+x+' '+gains[i]+' '+(x+50)+' '+gains[i]
 }
 path+=' H1000';
 $('eqLine').setAttribute('d',path);
 $('eqShade').setAttribute('d',path+' V260 H0Z')
}
function updateStudio(persist=true){
 if(persist&&window.aoiParty?.following)persist=false;
 if(persist)window.aoiSharedSound=false;
 if(persist){
  try{store[soundKey||'audioFX']=JSON.stringify(fx)}
  catch{notify(tr('Локальное хранилище заполнено.'),true)}
 }
 $('process').checked=fx.on;$('lockTone').checked=fx.lock;
 for(const id of ['speed','pitch','room','echo','pan','width','preamp']){
  $(id).value=fx[id];bar(id);
  const v=fx[id],sign=v>0?'+':'';
  $(id==='speed'?'rateVal':id+'Val').textContent=id==='speed'?(v/100).toFixed(2)+'×':id==='pitch'?sign+v+tr(' пт'):id==='preamp'?sign+v+tr(' дБ'):id==='pan'?(v===0?tr('Центр'):(v<0?tr('Л '):tr('П '))+Math.abs(v)):(v+'%');
 }
 $$('[data-band]').forEach((input,i)=>{
  input.value=fx.curve[i];input.nextSibling.textContent=(fx.curve[i]>0?'+':'')+fx.curve[i];
 });
 plotBands();
 for(const b of $$('[data-preset],[data-curve]')){
  const selected=b.dataset.preset?fx.mode===b.dataset.preset:fx.eq===b.dataset.curve;
  b.classList.toggle('chosen',selected);b.setAttribute('aria-pressed',String(selected))
 }
 const effect=fx.on&&(fx.mode!=='Оригинал'||fx.pitch||fx.pan||fx.width!==100);
 $('fxLabel').textContent=effect?(fx.mode==='Вручную'||fx.mode==='Оригинал'?(fx.speed/100).toFixed(2)+'×':fx.mode):tr('Эффекты');
 $('fx').classList.toggle('enabled',!!effect);
 $('eq').classList.toggle('enabled',fx.on&&(!!fx.preamp||fx.curve.some(Boolean)));
 if(!fx.on){$('fxLabel').textContent=tr('Эффекты')}
 audioSettings();window.dispatchEvent(new Event('aoi-sound'))
}
for(const [name,v] of Object.entries(rates)){
 const b=el('button','',tr(name));b.dataset.preset=name;b.append(el('small','',(v[0]/100).toFixed(2)+'×'));
 b.insertAdjacentHTML('beforeend','<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="'+presetGlyphs[name]+'"/></svg>');
 b.onclick=()=>{Object.assign(fx,{mode:name,speed:v[0],lock:v[1],room:v[2],echo:v[3],pitch:0,on:true});updateStudio()};
 $('presets').append(b)
}
function setCurve(name){
 fx.on=true;fx.eq=name;fx.curve=[...curves[name]];fx.preamp=name==='Свой'?Number(store.myPre||0):Math.min(0,-Math.max(...fx.curve)*.65);fx.preamp=Math.round(fx.preamp*2)/2;updateStudio()
}
for(const name in curves){
 const b=el('button','',tr(name));b.dataset.curve=name;b.onclick=()=>setCurve(name);$('eqModes').append(b)
}
freq.forEach((hz,i)=>{
 const block=el('label','band'),input=el('input','fader');
 input.type='range';input.min=-12;input.max=12;input.step=.5;input.dataset.band=i;input.title=hz+tr(' Гц');
 block.append(el('span','',hz>=1000?hz/1000+'k':hz),input,el('output'));$('bands').append(block);
 input.oninput=()=>{fx.on=true;fx.curve[i]=Number(input.value);fx.eq='Вручную';updateStudio()};
 input.ondblclick=()=>{input.value=0;input.oninput()}
});
for(const id of ['speed','pitch','room','pan','echo','width','preamp']){
 $(id).oninput=()=>{
  fx.on=true;fx[id]=Number($(id).value);
  if(id!=='preamp')fx.mode='Вручную';updateStudio()
 };
 $(id).ondblclick=()=>{$(id).value=baseSound[id];$(id).oninput()}
}
$('lockTone').onchange=()=>{fx.on=true;fx.mode='Вручную';fx.lock=$('lockTone').checked;updateStudio()};
$('process').onchange=()=>{fx.on=$('process').checked;updateStudio()};
on('saveEq',()=>{curves.Свой=[...fx.curve];store.myCurve=JSON.stringify(fx.curve);store.myPre=fx.preamp;fx.eq='Свой';updateStudio();notify(tr('Твой эквалайзер сохранён'))});
on('neutral',()=>{fx={...baseSound,curve:Array(10).fill(0)};updateStudio()});
function studio(eq){
 if(!$('effects').open&&!soundKey)beforeEditing=structuredClone(fx);
 $('rack').hidden=eq;$('eqRack').hidden=!eq;
 $('fxTab').classList.toggle('chosen',!eq);$('eqTab').classList.toggle('chosen',eq);
 if(!$('effects').open)$('effects').showModal()
}
on('fxTab',()=>studio(false));on('eqTab',()=>studio(true));on('fx',()=>studio(false));on('eq',()=>studio(true));
on('doneFx',()=>$('effects').close());updateStudio();

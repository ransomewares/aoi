'use strict';
const say=(ru,en)=>language==='en'?en:ru;
const aoiOrigin='https://aoi-sync.aoi-music.workers.dev';
const glowButton=(text,action,style='plain',symbol='')=>{
 const btn=el('button',style);btn.title=text;btn.setAttribute('aria-label',text);
 if(symbol)btn.innerHTML=ico(symbol);
 if(!style.includes('icon'))btn.append(text);
 btn.onclick=action;return btn
};
async function copyAoiLink(url){
 try{await navigator.clipboard.writeText(url);notify(say('Ссылка скопирована','Link copied'))}
 catch{aoiMoments.linkField(url)}
}
// A compact, bounded sound signature. Older presets keep their numeric index.
const soundPacket=(()=>{
 const fields=['speed','pitch','room','echo','pan','width','preamp'];
 const bounds=[[50,200],[-12,12],[0,80],[0,60],[-100,100],[0,180],[-12,8]];
 const names=Object.keys(rates);
 function encode(f){
  f=f.on?f:baseSound;
  return [Math.max(0,names.indexOf(f.mode)),+f.lock,...fields.map(k=>f[k]),...f.curve].join(',')
 }
 function decode(value){
  if(typeof value!=='string'||value.length>145||!/^[\d,.-]+$/.test(value))return;
  const nums=value.split(',');
  if(nums.some(v=>! /^-?\d{1,3}(\.\d{1,3})?$/.test(v)))return;
  const [index,lock,...list]=nums.map(Number),mode=names[index];
  if(!mode)return;
  if(!list.length&&lock===undefined){
   const [speed,lock,room,echo]=rates[mode];
   return {...structuredClone(baseSound),speed,lock,room,echo,mode}
  }
  if(list.length!==17||![0,1].includes(lock))return;
  const result={...baseSound,mode,lock:!!lock,curve:list.slice(7),eq:'Вручную'};
  for(let i=0;i<list.length;i++){
   const [lo,hi]=bounds[i]||[-12,12],v=list[i];
   if(v<lo||v>hi||(i<7&&i!==1&&i!==6&&!Number.isInteger(v)))return;
   if(i<7)result[fields[i]]=v
  }
  if(!index&&encode(result)!==encode(baseSound))result.mode='Вручную';
  return result
 }
 function apply(packet){
  const next=decode(packet);
  if(!next)return;
  window.aoiSharedSound=true;
  if(encode(fx)!==packet){fx=next;updateStudio(false)}
 }
 return {encode,decode,apply}
})();
window.aoiMoments=(()=>{
 const box=$('resonance'),panes=['moments','clips','friends'];
 let all=[],byTrack=[],pane='moments',pending=null,waiting='',deferred=null;
 const star='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M10 3c1.3 6.7 2.4 8.3 8 10-5.6 1.5-6.7 3.2-8 9-1.6-5.9-2.8-8.5-8-9 5-1.5 6.7-3.3 8-10Z"/><path d="M19 2v6m-3-3h6" stroke-linecap="round"/></svg>';
 const buttons=['songMenu','cinemaMode'].map((anchor,i)=>{
  const b=glowButton('',()=>open('moments'),'icon momentStar');b.innerHTML=star;b.id=i?'cinemaMoments':'momentsOpen';$(anchor).before(b);return b
 });
 const rails=['seek','cinemaSeek'].map(id=>{
  const rail=el('span','pinRail');$(id).after(rail);return rail
 });
 function open(id){
  pane=id;
  for(const name of panes)$(name).hidden=name!==id;
  for(const tab of $$('#resTabs button')){
   const selected=tab.dataset.pane===id;
   tab.setAttribute('aria-pressed',String(selected));tab.classList.toggle('chosen',selected);
   if(selected)$('resTitle').textContent=tab.textContent
  }
  if(!box.open)box.showModal();
  draw();window.dispatchEvent(new CustomEvent('aoi-pane',{detail:id}))
 }
 for(const b of $$('#resTabs button'))b.onclick=()=>open(b.dataset.pane);
 const startOf=t=>t&&all.find(m=>m.first&&m.key===t.syncId)?.ms/1000;
 function refresh(){
  all=read('moments',[]);
  byTrack=all.filter(m=>m.key===current?.syncId).sort((a,b)=>a.ms-b.ms);
  const title=say('Моменты · Клипы · Вместе','Moments · Clips · Together');
  for(const b of buttons){b.title=title;b.setAttribute('aria-label',title);b.classList.toggle('lit',!!byTrack.length)}
  for(const rail of rails){
   rail.replaceChildren();
   if(!current?.duration)continue;
   for(const m of byTrack){
    const t=m.ms/1000;
    if(t>=current.duration)continue;
    const b=glowButton(clock(t)+' · '+m.name,()=>jump(t),'icon pinPoint');
    b.innerHTML=star;b.style.left=(100*t/current.duration)+'%';rail.append(b)
   }
  }
  if(box.open&&pane==='moments')draw()
 }
 function save(){write('moments',all);refresh()}
 function add(at=player.currentTime){
  if(!ready||!current?.syncId||!Number.isFinite(at)||!Number.isFinite(player.duration))return;
  const ms=Math.round(at*1000);
  if(byTrack.some(m=>Math.abs(m.ms-ms)<200))return notify(say('Момент уже сохранён','Moment already saved'));
  if(all.length>=600)return notify(say('Уже есть 600 моментов. Удали один из них.','You have 600 moments. Remove one first.'),true);
  all.push({id:crypto.randomUUID(),key:current.syncId,ms,name:say('Момент ','Moment ')+clock(at),first:false});
  save();notify('✦  '+clock(at)+say(' · Момент сохранён',' · Moment saved'));
  if(box.open)$('pins').querySelector('[data-ms="'+ms+'"]')?.select()
 }
 function jump(t){
  if(!ready||!Number.isFinite(player.duration)||t>=player.duration)return;
  if(window.aoiParty?.following)return notify(say('Перемоткой управляет ведущий','The host controls seeking'));
  resetLoop();player.currentTime=t;playNow()
 }
 function draw(){
  if(!box.open||pane!=='moments')return;
  $('momentTrack').textContent=current?[current.artist,current.title].join('  ·  '):'aoi';
  $('markHere').disabled=!ready||!current?.hasAudio;
  $('mapPreview').hidden=!(current?.preview>0&&current.preview<current.duration*1000);
  $('shareSong').disabled=!(current?.setId>0&&current.hasAudio);
  const pins=$('pins');pins.replaceChildren();
  if(!byTrack.length)pins.append(el('p','resHint',say('Нажми M на любимом фрагменте. Нажми на звезду над волной, чтобы вернуться к нему.','Press M to mark a favourite part. Click its star above the waveform to jump back.')));
  for(const m of byTrack){
   const r=el('div','row pinRow'),t=m.ms/1000,input=el('input','grow');
   input.type='text';input.maxLength=60;input.value=m.name;input.dataset.ms=m.ms;
   input.setAttribute('aria-label',say('Имя момента','Moment name'));
   input.onkeydown=e=>{if(e.key==='Enter')input.blur()};
   input.onchange=()=>{
    m.name=input.value.trim()||clock(t);input.value=m.name;write('moments',all);
    for(const rail of rails){
     const point=rail.children[byTrack.indexOf(m)];
     if(point){point.title=clock(t)+' · '+m.name;point.setAttribute('aria-label',point.title)}
    }
   };
   const first=glowButton(m.first?say('Сбросить старт','Reset start'):say('Начинать с этого места','Start here'),()=>{
    for(const other of byTrack)other.first=other===m&&!m.first;save()
   },'plain');
   first.textContent=m.first?'✓ '+say('Старт','Start'):say('Старт','Start');first.setAttribute('aria-pressed',String(m.first));
   r.append(glowButton(clock(t),()=>jump(t),'plain','play'),input,first,
    glowButton(say('Создать клип','Make clip'),()=>{open('clips');window.aoiClipAt(t)},'icon','disc'),
    glowButton(say('Скопировать ссылку','Copy link'),()=>share(t),'icon','share'),
    glowButton(say('Удалить','Delete'),()=>{all=all.filter(p=>p!==m);save()},'icon','close'));
   pins.append(r)
  }
 }
 function share(t){
  if(!(current?.setId>0))return notify(say('У карты нет ID на osu!','This map has no osu! ID'),true);
  const f=soundPacket.encode(fx),sound=soundPacket.decode(f.split(',')[0]);
  const params=new URLSearchParams({t:String(Math.round(t*1000)/1000),fx:soundPacket.encode(sound)===f?f.split(',')[0]:f});
  if(/^[mh][a-f0-9]{1,64}$/.test(current.syncId))params.set('v',current.syncId);
  params.set('title',Array.from(current.title).slice(0,64).join(''));
  params.set('artist',Array.from(current.artist).slice(0,48).join(''));
  if(language==='en')params.set('lang','en');
  copyAoiLink(aoiOrigin+'/song/'+current.setId+'?'+params)
 }
 const field=el('form','row linkInput'),link=el('input','grow'),go=el('button','mini');
 link.type='url';link.maxLength=2000;link.required=true;link.placeholder='https://…';field.hidden=true;field.append(link,go);
 field.onsubmit=e=>{e.preventDefault();openLink(link.value.trim())};$('moments').append(field);
 function linkField(value=''){open('moments');field.hidden=false;link.value=value;link.select()}
 function openLink(raw){
  if(loading){waiting=raw;return}
  try{
   if(raw.length>2000)throw Error();
   const u=new URL(raw),protocol=u.protocol==='aoi:';
   if((!protocol&&u.origin!==aoiOrigin)||u.username||u.password||u.port)throw Error();
   const path=protocol?'/'+u.hostname+u.pathname:u.pathname;
   const secret=path==='/listen'?u.hash.slice(1):path.match(/^\/room\/([a-f0-9]{64})$/)?.[1];
   if(/^[a-f0-9]{64}$/.test(secret)){open('friends');window.aoiParty.invite(secret);return}
   const id=Number(path.match(/^\/song\/([1-9]\d{0,8})$/)?.[1]),at=Number(u.searchParams.get('t')||0);
   const sound=soundPacket.decode(u.searchParams.get('fx')||'0');
   if(!id||!Number.isFinite(at)||at<0||at>86400||!sound)throw Error();
   const v=u.searchParams.get('v');
   const song=(v&&rows.find(t=>t.setId===id&&t.syncId===v&&t.hasAudio))||rows.find(t=>t.setId===id&&t.hasAudio);
   if(!song){
    deferred={raw,id};open('moments');
    missing.hidden=false;missing.textContent=say('Нет в библиотеке · Открыть карту #','Missing · Open beatmap #')+id+' ↗';return
   }
   if(window.aoiParty?.active)return notify(say('Сначала выйди из комнаты','Leave the room first'),true);
   deferred=null;missing.hidden=true;field.hidden=true;
   if(box.open)box.close();
   pending={song,at,packet:soundPacket.encode(sound)};pick(song,true);follow(song)
  }catch{notify(say('Проверь ссылку aoi','Check the aoi link'),true)}
 }
 const missing=glowButton('',()=>openMap({setId:deferred.id}),'mini');
 missing.hidden=true;$('moments').append(missing);
 on('markHere',()=>add());on('mapPreview',()=>jump(current.preview/1000));
 on('shareSong',()=>share(player.currentTime));on('receiveLink',()=>linkField());
 function loaded(){
  refresh();
  if(waiting){const raw=waiting;waiting='';openLink(raw)}
  else if(deferred&&box.open&&rows.some(t=>t.setId===deferred.id&&t.hasAudio))openLink(deferred.raw)
 }
 box.addEventListener('close',()=>{field.hidden=missing.hidden=true;deferred=null});
 for(const name of ['aoi-account-in','aoi-language'])window.addEventListener(name,refresh);
 window.addEventListener('aoi-track',()=>{
  if(pending?.song!==current)pending=null;
  if(pending)soundPacket.apply(pending.packet);
  refresh()
 });
 window.addEventListener('aoi-ready',loaded);
 window.addEventListener('aoi-refresh',loaded);
 window.addEventListener('aoi-language',()=>{go.textContent=say('Открыть','Open');if(box.open)open(pane)});
 go.textContent=say('Открыть','Open');
 window.__TAURI__.core.invoke('launch_link').then(raw=>{if(raw)openLink(raw)}).catch(()=>{});
 onMedia('loadedmetadata',refresh);refresh();
 return {refresh,open,openLink,linkField,add,startOf,takeStart(t,resume){
  if(pending?.song===t){const at=pending.at;pending=null;return at}
  if(!(resume>1)&&!window.aoiParty?.following)return startOf(t)
 }}
})();

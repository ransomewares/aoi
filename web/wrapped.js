'use strict';
(()=>{
 const journal=createJournal(),dialog=$('wrapped'),poster=$('poster'),empty=$('wrappedEmpty');
 const owner=()=>localStorage.aoiActive||'guest';
 let stamp=null,erasing=false,lastSave=0;
 function sample(finish=false){
  if(erasing||!current||!ready||player.seeking){stamp=null;return}
  const next={pos:player.currentTime,rate:player.playbackRate,now:performance.now(),token,owner:owner()};
  if(stamp?.token===token&&stamp.owner===next.owner){
   const ms=playbackMillis(stamp,next);
   if(ms){
    journal.add(next.owner,dayKey(),current,ms);
    window.aoiPlaybackTime?.(ms)
   }
  }
  stamp=finish||player.paused||player.ended?null:next;
  if(finish||next.now-lastSave>(lastSave?10000:1800)){lastSave=next.now;journal.flush()}
 }
 function end(){sample(true);stamp=null;journal.flush()}
 for(const name of ['playing','timeupdate','ratechange','seeked'])onMedia(name,()=>sample());
 for(const name of ['pause','ended','waiting','error'])onMedia(name,end);
 onMedia('seeking',()=>{stamp=null});
 for(const name of ['aoi-depart','aoi-account-out','pagehide'])window.addEventListener(name,end);
 window.addEventListener('aoi-handoff',()=>sample());
 window.addEventListener('aoi-account-in',()=>{erasing=false;dialog.close();sample()});
 window.eraseStats=async()=>{
  end();erasing=true;
  try{await journal.erase(owner())}catch{notify(tr('Не удалось записать статистику'),true)}
 };
 document.addEventListener('visibilitychange',()=>{if(document.hidden){sample();journal.flush()}});
 let period='30',rank='tracks',revision=0,stats=null,art=null;
 const message=text=>$('wrappedMessage').textContent=tr(text);
 function lock(value){
  $('saveWrapped').disabled=$('copyWrapped').disabled=value;
  for(const b of $$('[data-period],[data-rank]'))b.disabled=value
 }
 function selection(){
  for(const b of $$('[data-period],[data-rank]')){
   const chosen=b.dataset.period===period||b.dataset.rank===rank;
   b.setAttribute('aria-pressed',String(chosen));b.classList.toggle('chosen',chosen)
  }
 }
 function length(ms,hero=false){
  const sec=Math.max(1,Math.floor(ms/1000)),minutes=Math.floor(sec/60);
  if(!minutes)return fmt(sec)+tr(' с');
  if(hero||minutes<60)return fmt(minutes)+tr(' мин');
  return fmt(Math.floor(minutes/60))+tr(' ч')+(minutes%60?' '+fmt(minutes%60)+tr(' мин'):'')
 }
 function draw(){
  if(!stats||!dialog.open)return;
  selection();message('Данные на этом устройстве');
  const accent=document.documentElement.classList.contains('light')?'#ff92bd':getComputedStyle(document.documentElement).getPropertyValue('--pink').trim()||'#ff89b4';
  const date=document.querySelector('[data-period="'+period+'"]').textContent+'  ·  '+new Date().toLocaleDateString(uiLocale(),{day:'numeric',month:'short',year:'numeric'});
  const title=tr(rank==='tracks'?'Любимые треки':'Любимые исполнители');
  const top=stats[rank].slice(0,5);
  const c=poster.getContext('2d',{alpha:false});
  poster.width=poster.height=1080;
  const rect=(x,y,w,h,r,color)=>{
   c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
  };
  const text=(value,x,y,size,weight,color,max=950,align='left')=>{
   c.font=weight+' '+size+'px "Manrope Variable","Segoe UI",sans-serif';
   c.fillStyle=color;c.textAlign=align;
   const s=String(value).replace(/\s+/g,' ').trim();
   if(c.measureText(s).width<=max){c.fillText(s,x,y);return}
   const chars=Array.from(s);let lo=0,hi=chars.length;
   while(lo<hi){
    const mid=Math.ceil((lo+hi)/2);
    if(c.measureText(chars.slice(0,mid).join('')+'…').width>max)hi=mid-1;else lo=mid
   }
   c.fillText(chars.slice(0,lo).join('').trimEnd()+'…',x,y)
  };
  const ink='#111217';
  c.fillStyle=ink;c.fillRect(0,0,1080,1080);
  const glow=c.createRadialGradient(860,65,0,860,65,880);
  glow.addColorStop(0,accent);glow.addColorStop(1,ink);c.fillStyle=glow;c.fillRect(0,0,1080,600);
  if(art){
   const iw=art.naturalWidth,ih=art.naturalHeight,scale=Math.max(1080/iw,580/ih);
   c.drawImage(art,(1080-iw*scale)/2,(580-ih*scale)*.34,iw*scale,ih*scale)
  }
  const shade=c.createLinearGradient(0,0,0,565);
  shade.addColorStop(0,'#10101887');shade.addColorStop(.28,'#10101842');shade.addColorStop(1,ink);
  c.fillStyle=shade;c.fillRect(0,0,1080,1080);
  const side=c.createLinearGradient(0,0,905,0);
  side.addColorStop(0,'#101119b8');side.addColorStop(1,'#10111900');
  c.fillStyle=side;c.fillRect(0,0,1080,1080);
  text('aoi',62,95,62,830,'#fff');text('Wrapped',172,92,42,610,'#ffffffdf');
  text(date,1014,89,29,650,'#fff',580,'right');
  c.save();c.shadowColor='#08081266';c.shadowBlur=22;
  text(length(stats.total,true),56,330,132,805,'#fff',970);c.restore();
  const metrics=[[stats.days,'Дней с музыкой'],[stats.tracks.length,'Разных треков'],[stats.artists.length,'Исполнителей']];
  metrics.forEach(([n,key],i)=>{
   const x=66+i*332;
   if(i)rect(x-43,391,2,85,1,'#ffffff33');
   text(fmt(n),x,424,49,760,'#fff',275);text(tr(key),x,471,28,600,'#ffffffc0',290)
  });
  rect(66,524,948,2,1,'#ffffff21');
  text(title,66,600,42,750,'#fff');
  for(const [i,h] of [15,30,44,23,37,19].entries())rect(924+i*16,585-h/2,8,h,4,accent);
  top.forEach((v,i)=>{
   const y=682+i*80;
   if(top.length<=3){
    const height=354/top.length,mid=644+height*(i+.5);
    rect(66,mid-height/2,948,height-12,20,'#ffffff0a');
    text('0'+(i+1),95,mid+4,33,740,accent);
    text(rank==='artists'?v.artist:v.title,186,mid+(rank==='artists'?5:-10),top.length===1?52:36,760,'#fff',560);
    if(rank==='tracks')text(v.artist,186,mid+28,28,560,'#c8c8d2',542);
    text(length(v.ms),980,mid+3,28,670,'#fff',196,'right');return
   }
   text('0'+(i+1),66,y,29,730,accent);
   text(rank==='artists'?v.artist:v.title,144,y,34,720,'#fff',rank==='artists'?615:370);
   if(rank==='tracks')text(v.artist,544,y,27,550,'#c8c8d2',258);
   text(length(v.ms),1014,y,27,660,'#ffffffd6',194,'right');
   if(i<top.length-1)rect(144,y+26,870,1,1,'#ffffff17')
  });
  poster.setAttribute('aria-label',[date,length(stats.total,true),...metrics.map(([n,key])=>tr(key)+' '+n),title,...top.map(v=>[v.title,v.artist,length(v.ms)].filter(Boolean).join(' '))].join(', '))
 }
 async function refresh(){
  const rev=++revision;sample();selection();lock(true);art=null;
  $('wrappedData').hidden=true;empty.hidden=false;empty.textContent=tr('Собираю итоги…');
  try{
   const next=await journal.summary(owner(),period);
   if(rev!==revision||!dialog.open)return;
   stats=next;
   if(next.total<1000){
    empty.innerHTML=ico('wave');
    empty.append(el('strong','',tr('Здесь появятся твои итоги')),tr(player.paused?'Включи музыку в aoi. Время прослушивания хранится только на этом устройстве.':'Слушаешь сейчас? Открой итоги через несколько секунд.'));
    return
   }
   const t=next.tracks.map(v=>byKey.get(v.key)).find(t=>t&&(t.pics.length||t.scanArt));
   if(t){
    const img=new Image();img.crossOrigin='anonymous';img.decoding='async';
    img.src='http://beats.localhost/image/'+version+'/'+t.id+'/'+(artIndex.get(t.id)||0);
    try{await img.decode();if(rev===revision)art=img}catch{}
   }
   if(rev!==revision||!dialog.open)return;
   draw();empty.hidden=true;$('wrappedData').hidden=false
  }catch{if(rev===revision)empty.textContent=tr('Не удалось открыть статистику')}
  finally{if(rev===revision)lock(false)}
 }
 async function save(copy){
  const rev=revision;lock(true);
  try{
   await exportCanvas(poster,'aoi Wrapped '+dayKey()+' '+period+' '+rank,copy);
   if(rev===revision)message(copy?'Карточка скопирована':'Карточка сохранена в папке Cards')
  }catch{
   if(rev===revision)message(copy?'Не удалось скопировать. Попробуй скачать PNG.':'Не удалось сохранить карточку')
  }finally{if(rev===revision)lock(false)}
 }
 for(const b of $$('[data-period]'))b.onclick=()=>{period=b.dataset.period;refresh()};
 for(const b of $$('[data-rank]'))b.onclick=()=>{rank=b.dataset.rank;draw()};
 on('shelfWrapped',()=>{dialog.showModal();refresh()});
 on('saveWrapped',()=>save(false));on('copyWrapped',()=>save(true));
 dialog.addEventListener('close',()=>{revision++;stats=art=null;poster.width=poster.height=1});
})();

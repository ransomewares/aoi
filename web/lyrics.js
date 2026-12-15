'use strict';
// Standard and Enhanced LRC. Keep time on the original media timeline even when playbackRate changes.
function parseLrc(source){
 const time=(m,s)=>Number(m)*60+Number(s.replace(',','.'));
 const offset=Number(source.match(/\[offset:\s*([+-]?\d+)\]/i)?.[1]||0)/1000;
 const lines=[];
 for(const raw of source.split(/\r?\n/)){
  const heads=[...raw.matchAll(/\[(\d+):(\d{1,2}(?:[.,]\d+)?)\]/g)];
  if(!heads.length)continue;
  const strip=raw.replace(/\[\d+:\d{1,2}(?:[.,]\d+)?\]/g,'').trim();
  const matches=[...strip.matchAll(/<(\d+):(\d{1,2}(?:[.,]\d+)?)>/g)];
  for(const [,m,s] of heads){
   const start=time(m,s)-offset;const words=[];
   const push=(at,txt)=>{if(txt)words.push({at,text:txt})};
   push(start,strip.slice(0,matches[0]?.index??strip.length));
   for(let i=0;i<matches.length;i++){
    const [full,min,sec]=matches[i];
    push(time(min,sec)-offset+time(m,s)-time(heads[0][1],heads[0][2]),strip.slice(matches[i].index+full.length,matches[i+1]?.index??strip.length))
   }
   if(words.length)lines.push({start,words})
  }
 }
 return lines.sort((a,b)=>a.start-b.start)
}
(()=>{
 const dialog=$('lyrics'),pane=$('wordsPane'),verse=$('verse'),info=$('lyricsInfo');
 let song=null,data=null,lines=[],buttons=[],last=-2,shift=0,frame=0,hold=0;
 const stop=()=>{cancelAnimationFrame(frame);frame=0;last=-2};
 const message=text=>{stop();verse.replaceChildren(el('p','noLyrics',text));pane.scrollTop=0};
 const db=new Promise(resolve=>{
  const req=indexedDB.open('aoi-lyrics',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('texts');
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>resolve(null)
 });
 async function cache(key,write){
  const storage=await db;if(!storage)return null;
  return new Promise(resolve=>{
   const store=storage.transaction('texts',write?'readwrite':'readonly').objectStore('texts');
   const op=write?store.put(write,key):store.get(key);
   op.onerror=()=>resolve(null);op.onsuccess=()=>resolve(op.result)
  })
 }
 function step(){
  if(!dialog.open||!song||!lines.length)return;
  const sec=player.currentTime+shift;
  let lo=0,hi=lines.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(lines[mid].start<=sec)lo=mid+1;else hi=mid}
  const index=lo-1;
  if(index!==last){
   if(last>=0)buttons[last]?.classList.remove('now');
   last=index;
   if(index>=0)buttons[index].classList.add('now');
   const focus=buttons[Math.max(0,index)];
   if(performance.now()>hold)pane.scrollTo({top:focus.offsetTop-(pane.clientHeight-focus.offsetHeight)/2,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  }
  if(index>=0&&lines[index].words.length>1){
   const spans=buttons[index].children;
   const words=lines[index].words;
   for(let i=0;i<spans.length;i++){
    const reached=sec>=words[i].at;
    spans[i].classList.toggle('sung',reached);spans[i].classList.toggle('singing',reached&&(!words[i+1]||words[i+1].at>sec))
   }
  }
  frame=requestAnimationFrame(step)
 }
 pane.addEventListener('wheel',()=>{hold=performance.now()+3500;setTimeout(()=>{if(performance.now()>=hold)last=-2},3600)},{passive:true});
 function draw(value){
  stop();hold=0;data=value;shift=value.shift||0;$('offset').value=shift;
  lines=parseLrc(value.text);
  if(!lines.length){message('Не нашёл меток времени. Выбери файл LRC или Enhanced LRC.');return}
  cache(song.key,data);
  info.textContent=value.source+' · '+(lines.some(l=>l.words.length>1)?'По словам':'По строкам');
  buttons=lines.map(line=>{
   const b=el('button','lyricLine');
   for(const w of line.words)b.append(el('span','',w.text));
   b.onclick=()=>{if(Number.isFinite(player.duration)){player.currentTime=Math.max(0,Math.min(player.duration,line.start-shift+.01));last=-2;hold=0}};
   return b
  });
  verse.replaceChildren(...buttons);step()
 }
 async function refresh(){
  stop();song=current;data=null;lines=[];shift=0;$('offset').value='0';
  if(!song)return;
  const t=song;$('lyricsTitle').textContent=t.title;info.textContent=t.artist;
  message('Открой LRC с компьютера или найди текст в LRCLIB. Поиск передаст сервису название трека и исполнителя.');
  const saved=await cache(t.key);if(song===t&&saved&&dialog.open)draw(saved)
 }
 function open(){if(!current)return;dialog.showModal();refresh()}
 const playIcon=()=>{$('wordsPlay').innerHTML=ico(player.paused?'play':'pause')};
 on('wordsPlay',toggle);player.addEventListener('play',playIcon);player.addEventListener('pause',playIcon);
 dialog.addEventListener('keydown',e=>{if(e.code==='Space'&&!e.target.matches('input')){e.preventDefault();e.stopPropagation();toggle()}});
 on('lyricsButton',open);
 document.addEventListener('keydown',e=>{if(e.code==='KeyL'&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.target.matches('input,textarea')&&!document.querySelector('dialog[open]'))open()});
 window.aoiLyricsChanged=()=>{if(dialog.open)refresh()};
 dialog.addEventListener('close',()=>{song=null;stop()});
 on('openWords',async()=>{
  const t=song;
  try{
   const text=await window.__TAURI__.core.invoke('account',{operation:'lyrics',value:null});
   if(t===song&&song&&text)draw({source:'Локальный LRC',text,shift:0})
  }catch(e){if(t===song)message('Не удалось открыть файл. Выбери LRC в кодировке UTF-8.')}
 });
 function changeShift(v){
  shift=Math.min(3600,Math.max(-3600,Number(v)||0));$('offset').value=shift;
  if(data&&song){data.shift=shift;cache(song.key,data);last=-2}
 }
 $('offset').onchange=e=>changeShift(e.target.value);
 on('wordsMinus',()=>changeShift(shift-.25));on('wordsPlus',()=>changeShift(shift+.25));
 on('findWords',async()=>{
  const t=song;if(!t)return;
  const title=t.title.replace(/\s*[(\[]((tv|short|cut|game|osu!)\s*(size|edit|ver\.?|version)?\.?)[)\]]\s*$/i,'');
  message('Ищу синхронизированные тексты…');$('findWords').disabled=true;
  try{
   const query=new URLSearchParams({artist_name:t.artist,track_name:title});
   const res=await fetch('https://lrclib.net/api/search?'+query,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(13000)});
   if(!res.ok)throw Error();
   const hits=(await res.json()).filter(h=>h.syncedLyrics&&h.syncedLyrics.length<500000);
   if(song!==t)return;
   if(!hits.length){message('Для этой версии не нашлось текста с метками времени. Можно открыть свой LRC.');return}
   const diff=h=>Math.abs(h.duration-(player.duration||t.seconds));
   hits.sort((a,b)=>diff(a)-diff(b));
   info.textContent='Выбери запись · '+clock(player.duration||t.seconds);
   verse.replaceChildren();
   for(const h of hits.slice(0,12)){
    const b=el('button','lyricsHit');
    const label=el('span','grow el');label.append(el('strong','el',h.trackName),el('small','el',h.artistName+' · '+(h.albumName||'LRCLIB')));
    b.append(label,el('span',diff(h)<3?'sameTime':'',clock(h.duration)));
    b.onclick=()=>{draw({text:h.syncedLyrics,source:'LRCLIB',shift:0});if(diff(h)>4)info.textContent+=' · Длина отличается, проверь сдвиг'};
    verse.append(b)
   }
  }catch{if(song===t)message('Не удалось подключиться к LRCLIB. Повтори поиск или открой локальный файл.')}
  finally{$('findWords').disabled=false}
 })
})();

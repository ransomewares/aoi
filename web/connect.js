'use strict';
let sourceError='',gameKind='osu!lazer',justSelected=false,focusMode=false;
const countName=(n,forms)=>language==="en"?forms[n===1?0:2]:forms[n%100>10&&n%100<15?2:n%10===1?0:n%10>=2&&n%10<=4?1:2];
const wordmark=document.querySelector('.brand').cloneNode(true);
const symbol=el('span','brandMark');symbol.append(...wordmark.querySelector('.brandMark').childNodes);wordmark.querySelector('.brandMark').replaceWith(symbol);
$('symbol').append(wordmark);
function savePosition(){
 if(ready&&current&&Number.isFinite(player.currentTime))write('pos',{key:current.key,time:player.currentTime})
}
function sourceChoices(m){
 loading=false;$('loader').hidden=true;$('prefs').close();
 $('dismissEntry').hidden=!current;
 $('entryTitle').textContent=current?tr('Сменить папку'):tr('Выбери папку osu!');
 $('pickError').hidden=!m.error;$('pickError').textContent=localError(m.error)||'';sourceError=m.error||'';$('refresh').classList.remove('spinning');
 $('discovery').hidden=!m.candidates.length;$('places').replaceChildren();
 for(const place of m.candidates){
  const b=el('button','candidate');
  const label=el('span','grow');
  label.append(el('strong','',place.kind),el('small','el',place.root));
  const symbol=el('span','sourceIcon');symbol.innerHTML=ico(place.kind==='osu!lazer'?'disc':'folder');
  b.append(symbol,label);b.title=place.root;
  if(m.root===place.root){b.append(el('span','picked',tr('Подключено')));b.onclick=()=>$('connect').close()}
  else{b.insertAdjacentHTML('beforeend',ico('right'));b.onclick=()=>connect(place.selection)}
  $('places').append(b)
 }
 if(!m.error)$('pathText').value='';
 if(!$('connect').open)current?$('connect').showModal():$('connect').show();
 $('connect').scrollTop=0
}
function connect(path){justSelected=true;post('connect',{path})}
function askSource(){
 if(loading||saving)return;
 $('prefs').close();post('choices')
}
$('connect').oncancel=e=>{if(!current)e.preventDefault()};
$('connect').onclick=e=>{if(current&&e.target===$('connect'))$('connect').close()};
on('status',askSource);on('changeSource',askSource);on('choose',()=>post('choices'));
on('browse',()=>{justSelected=true;post('source')});
$('pastePath').onsubmit=e=>{
 e.preventDefault();const path=$('pathText').value.trim();if(path)connect(path);else $('pathText').focus()
};
function renderGameLists(){
 const pane=$('gameResults');pane.replaceChildren();
 const q=norm($('findGameList').value.trim());
 for(const set of sets){
  if(q&&!norm(set.name).includes(q))continue;
  const n=set.keys.length,t=byKey.get(set.keys[0]);
  const b=el('button','gameCard');
  const thumb=el('div','miniArt');thumb.innerHTML=ico('stack');
  if(t&&(t.pics.length||t.scanArt)){
   thumb.append(thumbnail(t))
  }
  const lines=el('div','grow');
  lines.append(el('strong','el',set.name||tr('Без названия')),el('small','el',n?fmt(n)+' '+countName(n,[tr('трек'),tr('трека'),tr('треков')]):tr('Нет доступных карт')));
  b.append(thumb,lines);b.insertAdjacentHTML('beforeend',ico('right'));b.disabled=!n;
  b.title=set.name;
  b.onclick=()=>{$('gameLists').close();setStage(false);browseShelf(set)};
  pane.append(b)
 }
 if(!pane.children.length)pane.append(el('p','noBooks',sets.length?tr('Ничего не нашлось.'):gameKind==='osu!stable'?tr('Коллекции не найдены. Проверь, что рядом с Songs есть collection.db.'):tr('В этой библиотеке ещё нет коллекций.')))
}
$('findGameList').oninput=renderGameLists;
on('collections',()=>{
 $('gameHeading').textContent=tr('Коллекции ')+gameKind+' · '+sets.length;
 $('findGameList').value='';renderGameLists();$('gameLists').showModal();$('gameResults').scrollTop=0
});
let peaks=null,waveTimer=0,waveRequest=null,waveKey=-1;
const inStage=()=>focusMode&&!document.body.classList.contains('compact');
const libraryWave=$('libraryWave'),waveCache=new Map();
libraryWave.checked=read('libraryWave',true);
function waveVisible(){return !document.body.classList.contains('compact')&&(focusMode||libraryWave.checked||$('immersion').open)}
function trackInStage(){
 peaks=waveCache.get(current.key)||null;clearTimeout(waveTimer);waveRequest?.abort();waveKey=-1;paintWave();renderFollowing()
}
function renderFollowing(){
 if(!inStage()||$('lineup').open)return;
 const pane=$('coming'),count=Math.max(1,Math.min(5,Math.floor((pane.clientHeight+3)/50)));
 const tracks=up.slice(0,count);
 while(pane.children.length>tracks.length)discardItem(pane.lastElementChild);
 if(!tracks.length){pane.append(el('p','noBooks',tr('Очередь пуста. Добавь треки из медиатеки.')));return}
 for(const [i,t] of tracks.entries()){
  const prev=pane.children[i],index=artIndex.get(t.id)||0;
  const time=t.duration?clock(t.duration):t.seconds?'≈ '+clock(t.seconds):'';
  if(prev?.song===t&&prev.artIndex===index){
   if(prev.lastChild.textContent!==time)prev.lastChild.textContent=time;
   continue
  }
  const line=item(t);line.song=t;line.artIndex=index;
  line.setAttribute('role','button');line.tabIndex=0;
  line.append(el('time','',time));
  line.onclick=()=>{up.splice(i,1);if(i<manual)manual--;pick(t,true,'next');follow(t)};
  line.onkeydown=e=>{if(e.key==='Enter')line.click()};
  pane.insertBefore(line,prev||null);discardItem(prev)
 }
}
function setStage(open){
 const next=!!(open&&current);
 if(focusMode===next)return;
 // Commit before animating. Revisiting a view cannot be overtaken by a pending snapshot.
 focusMode=next;
 document.body.classList.toggle('stage',focusMode);
 $('toLibrary').setAttribute('aria-pressed',String(!focusMode));$('toStage').setAttribute('aria-pressed',String(focusMode));
 $('toLibrary').classList.toggle('active',!focusMode);$('toStage').classList.toggle('active',focusMode);
 if(focusMode)renderFollowing();
 else{
  for(const line of [...$('coming').children])discardItem(line);
  if(current)follow(current)
 }
 refreshWave();
 const software=document.documentElement.classList.contains('software');
 const pane=software?$('description'):$('panel');
 motion(pane,[{opacity:.55,transform:focusMode?'translateX(-14px)':'translateY(-8px)'},{opacity:1,transform:'none'}],280);
 if(!software&&!focusMode)motion($('left'),[{opacity:.4,transform:'translateX(-12px)'},{opacity:1,transform:'none'}],255)
}
on('toStage',()=>setStage(true));on('toLibrary',()=>setStage(false));on('allQueue',()=>$('queue').click());
function requestWave(){
 clearTimeout(waveTimer);
 if(document.hidden||!waveVisible()||!current||!ready||!player.duration||peaks||waveKey===token||player.duration>900)return;
 const n=token,v=version,t=current;
 // Keep the ordinary seek bar while skipping or exporting. Only analyse a settled track.
 waveTimer=setTimeout(async()=>{
  if(document.hidden||!waveVisible()||n!==token||v!==version||waveKey===n||peaks)return;
  if(saving||scrollEl.classList.contains('flinging')){requestWave();return}
  waveKey=n;waveRequest=new AbortController();
  try{
   const r=await fetch('http://beats.localhost/wave/'+v+'/'+t.id,{signal:waveRequest.signal});
   if(!r.ok||n!==token)return;
   const values=await r.json();
   if(n!==token||values.length!==850)return;
   peaks=Float32Array.from(values,x=>x/255);
   if(waveCache.size>=24)waveCache.delete(waveCache.keys().next().value);
   waveCache.set(t.key,peaks);paintWave()
  }catch{/* Unsupported formats keep the standard seek bar. */}
 },inStage()?350:1100)
}
let waveShape=null;
function paintWave(){
 const c=$('waveform'),show=!!peaks&&waveVisible();
 if(c.classList.contains('drawn')!==show)c.classList.toggle('drawn',show);
 if(!show||document.hidden)return;
 const w=c.clientWidth,h=c.clientHeight;
 if(!w||!h)return;
 const scale=Math.min(2,window.devicePixelRatio);
 const px=Math.round(w*scale),py=Math.round(h*scale);
 if(c.width!==px||c.height!==py){c.width=px;c.height=py}
 // Cache the bar geometry, then clip the same path for progress and the unplayed tail.
 if(!waveShape||waveShape.data!==peaks||waveShape.w!==w||waveShape.h!==h){
  const path=new Path2D(),bars=Math.max(1,Math.floor(w/(inStage()?4.6:4)));
  for(let i=0;i<bars;i++){
   const start=Math.floor(i*peaks.length/bars),end=Math.ceil((i+1)*peaks.length/bars);
   let amp=0,total=0;
   for(let j=start;j<end;j++){amp=Math.max(amp,peaks[j]);total+=peaks[j]}
   const height=Math.max(3,Math.pow(.53*amp+.47*total/(end-start),.81)*(h-4));
   path.roundRect(i*w/bars,(h-height)*.5,Math.max(1,w/bars-1.6),height,1.4)
  }
  waveShape={path,data:peaks,w,h}
 }
 const cx=c.getContext('2d',{willReadFrequently:true}),style=getComputedStyle(c);
 cx.setTransform(scale,0,0,scale,0,0);cx.clearRect(0,0,w,h);
 const x=Math.round(Number($('seek').value)*w/1000);
 cx.globalAlpha=.27;cx.fillStyle=style.color;cx.fill(waveShape.path);
 cx.globalAlpha=1;cx.fillStyle=style.getPropertyValue('--pink').trim();
 cx.save();cx.beginPath();cx.rect(0,0,x,h);cx.clip();cx.fill(waveShape.path);cx.restore();
 cx.beginPath();cx.roundRect(Math.max(0,Math.min(w-2,x-1)),0,2,h,1);cx.fill()
}
function refreshWave(){requestWave();paintWave()}
libraryWave.onchange=()=>{write('libraryWave',libraryWave.checked);refreshWave()};
window.addEventListener('aoi-display',refreshWave);
new ResizeObserver(paintWave).observe($('waveform'));
new ResizeObserver(()=>{if(inStage())renderFollowing()}).observe($('coming'));
player.addEventListener('timeupdate',paintWave);player.addEventListener('loadedmetadata',requestWave);
$('seek').addEventListener('input',paintWave);
$('themes').addEventListener('close',paintWave);
$('watch').checked=read('watch',true);
$('watch').onchange=()=>write('watch',$('watch').checked);
function checkLibrary(){
 if(!document.hidden&&$('watch').checked&&!loading&&!saving&&current&&!document.querySelector('dialog[open]'))post('check')
}
setInterval(checkLibrary,30000);
async function applyChanges(nextVersion){
 try{
  const db=await (await fetch('http://beats.localhost/library')).json();
  if(loading||db.root!==root||nextVersion<=version)return;
  const old=byKey,activeScope=scope,oldSets=sets.length,selectedKeys=[...selected].map(t=>t.key);
  const oldCount=rows.length,isFav=onlyFav;
  version=nextVersion;rows=db.tracks;
  for(const t of rows){
   t.search=norm([t.title,t.artist,t.mapper,t.setId>0?t.setId:'',t.alt].join(' '));
   t.duration=old.get(t.key)?.duration
  }
  artIndex.clear();initLibrary(db);
  onlyFav=isFav;scope=activeScope?.game?sets.find(s=>s.name===activeScope.name):activeScope;
  $('faves').classList.toggle('on',onlyFav);$('all').classList.toggle('on',!onlyFav&&!scope);libraryTitle();
  const remap=arr=>arr.map(t=>byKey.get(t.key)).filter(Boolean);
  selected=new Set(selectedKeys.map(k=>byKey.get(k)).filter(Boolean));
  const t=byKey.get(current.key);
  if(!t||!ready){
   const auto=wantPlay||!player.paused;sortRows();pick(t||shown[0]||rows[0],auto)
  }else{
   current=t;manual=remap(up.slice(0,manual)).length;
   up=remap(up);before=remap(before);order=remap(order);
   sortRows(true);
   showArt();renderFollowing();paintHeart();persistLater();
  }
  sourceSummary(db.sets);
  if($('gameLists').open)renderGameLists();
  if($('lineup').open)queueDraw();
  if(oldCount!==rows.length||oldSets!==sets.length)notify(tr('Медиатека обновлена · ')+fmt(rows.length)+tr(' записей'))
 }catch{notify(tr('Не удалось обновить библиотеку. Нажми F5 для повторной загрузки.'),true)}
}
document.addEventListener('DOMContentLoaded',()=>connected.then(()=>post('load',{reuse:true})).catch(e=>failed(String(e))),{once:true});

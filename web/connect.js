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
function trackInStage(){
 peaks=null;clearTimeout(waveTimer);waveRequest?.abort();waveKey=-1;paintWave();renderFollowing()
}
function renderFollowing(){
 if(!inStage())return;
 $('coming').replaceChildren();
 const count=Math.max(1,Math.min(5,Math.floor($('coming').clientHeight/48)));
 for(const [i,t] of up.slice(0,count).entries()){
  const line=item(t);line.setAttribute('role','button');line.tabIndex=0;
  line.append(el('time','',t.duration?clock(t.duration):t.seconds?'≈ '+clock(t.seconds):''));
  line.onclick=()=>{up.splice(i,1);if(i<manual)manual--;pick(t,true,'next');follow(t)};
  line.onkeydown=e=>{if(e.key==='Enter')line.click()};
  $('coming').append(line)
 }
 if(!up.length)$('coming').append(el('p','noBooks',tr('Очередь пуста. Добавь треки из медиатеки.')))
}
function setStage(open){
 const changed=focusMode!==Boolean(open&&current);
 focusMode=open&&!!current;
 if(changed)motion($('panel'),[{opacity:.35,transform:'translateY(9px) scale(.989)'},{opacity:1,transform:'none'}],335);
 if(changed&&!focusMode)motion($('left'),[{opacity:.1,transform:'translateX(-12px)'},{opacity:1,transform:'none'}],315);
 document.body.classList.toggle('stage',focusMode);
 $('toLibrary').setAttribute('aria-pressed',String(!focusMode));$('toStage').setAttribute('aria-pressed',String(focusMode));
 $('toLibrary').classList.toggle('active',!focusMode);$('toStage').classList.toggle('active',focusMode);
 if(focusMode){renderFollowing();requestWave();paintWave()}
 else{setTimeout(()=>{render(true);if(current)follow(current)},0)}
}
function changeView(open){
 if(!current||focusMode===open)return;
 if(!document.startViewTransition||!canMove()){setStage(open);return}
 const transition=document.startViewTransition(()=>setStage(open));
 transition.ready.catch(()=>{});
}
on('toStage',()=>changeView(true));on('toLibrary',()=>changeView(false));on('allQueue',()=>$('queue').click());
function requestWave(){
 if(document.hidden||!inStage()||!current||!ready||!player.duration||peaks||waveKey===token||player.duration>900)return;
 clearTimeout(waveTimer);
 const n=token,v=version,t=current;
 // Wait until skipping settles. The native decoder is cancelled when a new track starts.
 waveTimer=setTimeout(async()=>{
  if(!inStage()||n!==token||v!==version||waveKey===n)return;
  waveKey=n;waveRequest=new AbortController();
  try{
   const r=await fetch('http://beats.localhost/wave/'+v+'/'+t.id,{signal:waveRequest.signal});
   if(!r.ok||n!==token)return;
   const values=await r.json();
   if(n!==token||values.length!==850)return;
   peaks=Float32Array.from(values,x=>x/255);paintWave()
  }catch{/* The normal seek bar still works for formats with no waveform. */}
 },350)
}
function paintWave(){
 if(!inStage()||document.hidden)return;
 const c=$('waveform'),w=c.clientWidth,h=c.clientHeight;
 if(!w||!h)return;
 const scale=Math.min(2,window.devicePixelRatio);
 const px=Math.round(w*scale),py=Math.round(h*scale);
 if(c.width!==px||c.height!==py){c.width=px;c.height=py}
 const cx=c.getContext('2d',{willReadFrequently:true});
 cx.setTransform(scale,0,0,scale,0,0);cx.clearRect(0,0,w,h);
 const p=Number($('seek').value)/1000;
 const stroke=getComputedStyle(c).color,accent=getComputedStyle(c).getPropertyValue('--pink').trim();
 const bars=Math.floor(w/4.5);
 cx.fillStyle=stroke;
 for(let i=0;i<bars;i++){
  const start=Math.floor(i*850/bars),end=Math.ceil((i+1)*850/bars);
  let amp=0;if(peaks)for(let k=start;k<end;k++)amp=Math.max(amp,peaks[k]||0);
  const height=Math.max(4,amp*(h-5));
  cx.fillStyle=i/bars<p?accent:stroke;cx.globalAlpha=i/bars<p?1:.22;
  if(!peaks){cx.fillRect(i*w/bars,h/2-2,w/bars+1,4);continue}
  cx.beginPath();cx.roundRect(i*w/bars,(h-height)/2,w/bars-1.6,height,1.35);cx.fill()
 }
 cx.fillStyle=accent;cx.globalAlpha=1;cx.fillRect(Math.floor(p*(w-2)),1,2,h-2)
}
new ResizeObserver(()=>{if(inStage()){renderFollowing();requestWave();paintWave()}}).observe($('waveform'));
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
  const old=byKey,activeScope=scope,oldSets=sets.length,y=scrollEl.scrollTop,selectedKeys=[...selected].map(t=>t.key);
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
   const auto=!player.paused;sortRows();pick(t||shown[0]||rows[0],auto)
  }else{
   current=t;manual=remap(up.slice(0,manual)).length;
   up=remap(up);before=remap(before);order=remap(order);
   sortRows();scrollEl.scrollTop=y;render(true);
   showArt();renderFollowing();paintHeart();persistLater();
  }
  sourceSummary(db.sets);
  if($('gameLists').open)renderGameLists();
  if($('lineup').open)queueDraw();
  if(oldCount!==rows.length||oldSets!==sets.length)notify(tr('Медиатека обновлена · ')+fmt(rows.length)+tr(' записей'))
 }catch{notify(tr('Не удалось обновить библиотеку. Нажми F5 для повторной загрузки.'),true)}
}
document.addEventListener('DOMContentLoaded',()=>connected.then(()=>post('load')).catch(e=>failed(String(e))),{once:true});

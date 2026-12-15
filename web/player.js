'use strict';
const read=(key,d)=>{try{return JSON.parse(store[key])??d}catch{return d}};
const write=(k,v)=>{try{store[k]=JSON.stringify(v)}catch{notify(tr('Локальное хранилище заполнено.'),true)}};
let byKey=new Map(),sets=[],scope=null,up=[],before=[],order=[],manual=0,repeat=Number(store.repeat||0),shuffle=read('shuffle',false);
let books=read('books',[]),sessions=read('recent',[]),covers=read('art',{}),addTargets=[],editing,menuTarget;
var timeTimer;let startAt=0,persistTimer,sleepAt=0,previousRoot;
const historyList={get name(){return tr('История')},history:true};
function scheduleTimes(){
 clearTimeout(timeTimer);
 timeTimer=setTimeout(()=>{
  for(const [i] of visible){
   const t=shown[i];if(!t||!t.hasAudio||t.duration||t.checking)continue;
   t.checking=true;
   fetch('http://beats.localhost/time/'+version+'/'+t.id).then(r=>r.ok?r.json():0).then(length=>{
    if(!length||t.duration)return;t.duration=length;
    const time=visible.get(shown.indexOf(t))?.querySelector('time');if(time){time.textContent=clock(length);time.title=tr('Длительность трека')}
   }).catch(()=>{})
  }
 },320)
}
function initLibrary(db){
 if(previousRoot!==root)waveCache.clear();
 byKey=new Map(rows.map(t=>[t.key,t]));window.aoiLibrary?.();
 sets=db.collections.map(c=>({name:c.name,game:true,keys:c.ids.map(i=>rows[i]?.key).filter(Boolean)}));
 for(const t of rows)if(covers[t.key]&&(t.scanArt||covers[t.key]<t.pics.length))artIndex.set(t.id,covers[t.key]);
 scope=null;onlyFav=false;$('faves').classList.remove('on');$('all').classList.add('on');libraryTitle();
}
function rememberArt(){covers[current.key]=artIndex.get(current.id);write('art',covers)}
function scopeRows(){
 if(!scope)return rows;
 return (scope.history?sessions:scope.keys).map(k=>byKey.get(k)).filter(Boolean)
}
function libraryTitle(){
 setText('section',scope?.name||tr('Медиатека'));$('lists').classList.toggle('on',!!scope&&!scope.game);$('collections').classList.toggle('on',!!scope?.game);
 $('sort').hidden=!!scope;
}
function browseShelf(b){
 scope=b;onlyFav=false;$('faves').classList.remove('on');$('all').classList.remove('on');$('query').value='';$('clear').hidden=true;
 libraryTitle();chooseMode(false);filter();$('shelves').close()
}
function restorePlayer(keep){
 clearTimeout(persistTimer);
 const prev=read('session',{}),same=prev.root===root;
 const saved=$('remember').checked&&same?byKey.get(prev.key):null;
 const t=byKey.get(keep)||saved||shown[0]||rows[0];
 before=same?(prev.before||[]).map(k=>byKey.get(k)).filter(Boolean):[];
 const old=previousRoot===root&&current?.key===keep&&current?current:null;
 if((saved===t||old)&&Array.isArray(prev.up)){
  up=prev.up.map(k=>byKey.get(k)).filter(Boolean);
  manual=Math.min(prev.manual||0,up.length);
  order=(prev.order||[]).map(k=>byKey.get(k)).filter(Boolean)
 }else{resetQueue(t)}
 startAt=saved===t?prev.time||0:0;
 previousRoot=root;pick(t,false,'resume');follow(t);paintModes()
}
function saveSession(){
 if(!current||loading)return;
 const pack=x=>x.map(t=>t.key);
 const session={root,key:current.key,time:Number.isFinite(player.currentTime)&&ready?player.currentTime:0,up:pack(up),before:pack(before.slice(-120)),order:pack(order),manual};
 write('session',session)
}
function persistLater(){clearTimeout(persistTimer);persistTimer=setTimeout(saveSession,650)}
function resumeTrack(){
 if(startAt>1&&startAt<player.duration-2)player.currentTime=startAt;
 startAt=0;syncRate();persistLater();mediaPosition()
}
setInterval(()=>{if(ready&&!player.paused&&current){write('pos',{key:current.key,time:player.currentTime});mediaPosition()}},2200);
window.addEventListener('pagehide',saveSession);
function follow(t){
 if(focusMode||document.body.classList.contains('compact'))return;
 const i=shown.indexOf(t);if(i<0)return;
 if(i*rh<scrollEl.scrollTop||(i+1)*rh>scrollEl.scrollTop+scrollEl.clientHeight)scrollEl.scrollTop=Math.max(0,i*rh-rh*2)
}
function randomized(list,last=current){
 return shuffleTracks(list,$('smart').checked,last,sessions)
}
function resetQueue(t){
 order=shown.filter(x=>x.hasAudio);const idx=order.indexOf(t);
 up=shuffle?randomized(order.filter(a=>a!==t),t):order.slice(idx+1);manual=0
}
function prepareQueue(t,why){
 if(why!=='resume')startAt=0;
 if(current&&why!=='resume'&&why!=='back'&&current!==t&&current.hasAudio){
  before.push(current);before=before.slice(-120)
 }
 if(why==='direct')resetQueue(t);
 persistLater()
}
function selectedTrack(t,why){
 if(!t)return;
 post('title',{text:(t.artist+' — '+t.title).slice(0,200)});
 if('mediaSession' in navigator)navigator.mediaSession.metadata=new MediaMetadata({artist:t.artist,title:t.title,album:gameKind});
 if(why==='resume'&&$('remember').checked){const pos=read('pos',{});if(pos.key===t.key)startAt=pos.time}
 $('queue').title=fmt(up.length)+tr(' в очереди');
 if($('lineup').open)queueDraw();
 trackInStage()
}
function move(step,autoplay=!player.paused||wantPlay,auto=false){
 if(!current||loading||exportView())return;
 let t,why='next';
 if(step<0){
  if(before.length){t=before.pop();if(current.hasAudio){up.unshift(current);manual++}why='back'}
  else{const pool=order.length?order:shown.filter(e=>e.hasAudio);t=pool[(Math.max(0,pool.indexOf(current))-1+pool.length)%pool.length];why='direct'}
 }else{
  if(!up.length){
   if(auto&&repeat!==1){wantPlay=false;playing(false);write('pos',{});return}
   up=shuffle?randomized(order):order.slice();manual=0
  }
  t=up.shift();manual=Math.max(0,manual-1)
 }
 if(t){pick(t,autoplay,why);follow(t)}
}
function ended(){
 playing(false);wantPlay=false;
 if(loopB!==null){player.currentTime=loopA;playNow();return}
 if(exportView()){pendingNext=true;return}
 if(sleepAt===-1){setSleep(0);return}
 if(repeat===2){player.currentTime=$('trim').checked?waveCache.get(current.key)?.start||0:0;playNow();return}
 if($('autonext').checked)move(1,true,true)
}
function paintModes(){
 $('shuffle').classList.toggle('enabled',shuffle);$('shuffle').title=shuffle?tr('Вернуть порядок списка'):tr($('smart').checked?'Умное перемешивание':'Перемешать очередь');
 $('repeat').classList.toggle('enabled',repeat>0);$('repeat').classList.toggle('one',repeat===2);
 $('repeat').title=[tr('Повтор выключен'),tr('Повтор списка'),tr('Повтор трека')][repeat];
}
on('repeat',()=>{repeat=(repeat+1)%3;store.repeat=repeat;paintModes();notify($('repeat').title)});
on('shuffle',()=>{
 shuffle=!shuffle;write('shuffle',shuffle);
 const pending=up.slice(0,manual),tail=up.slice(manual);
 const index=new Map(order.map((t,i)=>[t,i])),pos=order.indexOf(current);
 const rank=t=>((index.get(t)??0)-pos+order.length)%Math.max(1,order.length);
 if(shuffle){
  const pinned=new Set(pending),rest=order.filter(t=>t!==current&&!pinned.has(t));up=pending.concat(randomized(rest,pending.at(-1)||current))
 }else up=pending.concat(tail.sort((a,b)=>rank(a)-rank(b)));
 paintModes();renderFollowing();persistLater();notify(shuffle?tr($('smart').checked?'Умное перемешивание':'Случайный порядок включён'):tr('Треки по порядку'))
});
function updateMedia(isPlaying){
 if(current&&isPlaying){
  sessions=[current.key,...sessions.filter(k=>k!==current.key)].slice(0,200);write('recent',sessions);
 }
 if(!isPlaying&&ready&&current&&!player.ended)write('pos',{key:current.key,time:player.currentTime});
 if('mediaSession' in navigator){navigator.mediaSession.playbackState=isPlaying?'playing':'paused';mediaPosition()}
}
function mediaPosition(){
 if(!navigator.mediaSession||!Number.isFinite(player.duration)||!player.duration)return;
 try{navigator.mediaSession.setPositionState({duration:player.duration,position:Math.min(player.currentTime,player.duration),playbackRate:player.playbackRate})}catch{}
}
if('mediaSession' in navigator){
 const skip=s=>{if(ready&&player.duration)player.currentTime=Math.max(0,Math.min(player.currentTime+s,player.duration))};
 for(const [action,handler] of Object.entries({
  play:playNow,pause:()=>{wantPlay=false;player.pause()},nexttrack:()=>move(1,true),previoustrack:()=>move(-1,true),
  seekforward:e=>skip(e.seekOffset||10),seekbackward:e=>skip(-(e.seekOffset||10)),seekto:e=>{if(ready)player.currentTime=e.seekTime},
  stop:()=>{player.pause();player.currentTime=0;wantPlay=false}
 }))try{navigator.mediaSession.setActionHandler(action,handler)}catch{}
}
function control(icon,title,fn){
 const b=el('button','icon');b.innerHTML=ico(icon);b.title=title;b.onclick=fn;return b
}
function item(t,header=false){
 const line=el('div','row item'),pic=el('div','miniArt');
 pic.innerHTML=ico('disc');
 if(t.pics.length||t.scanArt)pic.append(thumbnail(t,artIndex.get(t.id)||0))
 const label=el('div','grow');label.append(el('strong','el',t.title),el('small','el',t.artist));
 line.append(pic,label);if(header)line.classList.add('nowItem');return line
}
// The absolute scroll extent represents the entire queue. Only the visible controls exist.
const queuePane=$('queueRows'),queueList=$('queueList'),queueHeight=60;
const queuedRows=new Map();
function discardItem(line){
 if(!line)return;
 releaseThumb(line.querySelector('img[data-src]'));line.remove()
}
function repaintQueue(){
 if(!$('lineup').open)return;
 const y=queuePane.scrollTop;
 const start=Math.max(0,Math.floor(y/queueHeight)-2);
 const end=Math.min(up.length,Math.ceil((y+queuePane.clientHeight)/queueHeight)+2);
 for(const [i,line] of queuedRows){
  if(i>=start&&i<end&&line.song===up[i])continue;
  discardItem(line);queuedRows.delete(i)
 }
 function swap(i,j){
  if(j<0||j>=up.length)return;
  [up[i],up[j]]=[up[j],up[i]];queueChanged()
 }
 for(let i=end-1;i>=start;i--){
  const existing=queuedRows.get(i);
  if(existing){existing.lastChild.previousSibling.disabled=i===up.length-1;continue}
  const t=up[i],line=item(t);line.song=t;line.style.top=(i*queueHeight)+'px';
  line.setAttribute('role','listitem');line.setAttribute('aria-posinset',i+1);line.setAttribute('aria-setsize',up.length);
  line.querySelector('.grow').onclick=line.querySelector('.miniArt').onclick=()=>{
   if(up[i]!==t)return;
   up.splice(i,1);if(i<manual)manual--;pick(t,true,'next');follow(t);queueDraw()
  };
  const top=control('up',tr('Поднять'),()=>swap(i,i-1)),down=control('down',tr('Опустить'),()=>swap(i,i+1));
  top.disabled=i===0;down.disabled=i===up.length-1;
  line.append(top,down,control('close',tr('Убрать'),()=>{
   if(up[i]!==t)return;
   up.splice(i,1);if(i<manual)manual--;queueChanged()
  }));
  queueList.insertBefore(line,queuedRows.get(i+1)||null);queuedRows.set(i,line)
 }
}
function queueChanged(){
 $('queue').title=fmt(up.length)+tr(' в очереди');
 $('upcoming').textContent=up.length?tr('Дальше · ')+fmt(up.length):tr('Очередь пуста');
 $('clearQueue').hidden=!up.length;queueList.style.height=up.length*queueHeight+'px';
 repaintQueue();persistLater();renderFollowing()
}
function queueDraw(){
 const now=$('queueNow');
 if(now.firstChild?.song!==current){
  discardItem(now.firstChild);const line=item(current,true);line.song=current;now.append(line)
 }
 queueChanged()
}
queuePane.onscroll=repaintQueue;
new ResizeObserver(repaintQueue).observe(queuePane);
$('lineup').addEventListener('close',()=>{
 if($('lineup').open)return;
 queuedRows.forEach(discardItem);queuedRows.clear();discardItem($('queueNow').firstChild);renderFollowing()
});
on('queue',()=>{$('lineup').showModal();queuePane.scrollTop=0;queueDraw()});
on('clearQueue',()=>{up=[];manual=0;queueChanged()});
function songMenu(t,e){
 hideMenus();menuTarget=t;
 const m=$('context');m.hidden=false;
 m.querySelector('[data-act=remove]').hidden=!books.includes(scope)||!scope.keys.includes(t.key);
 for(const btn of m.querySelectorAll('[data-act=queue],[data-act=next]'))btn.disabled=!t.hasAudio;
 m.style.left=Math.max(8,Math.min(e.clientX,innerWidth-m.offsetWidth-14))+'px';m.style.top=Math.max(8,Math.min(e.clientY,innerHeight-m.offsetHeight-12))+'px'
}
on('songMenu',e=>{e.stopPropagation();songMenu(current,e)});
scrollEl.addEventListener('scroll',hideMenus);window.addEventListener('resize',hideMenus);
$$('[data-act]').forEach(n=>n.onclick=()=>{
 const t=menuTarget;
 switch(n.dataset.act){
  case 'next':case 'queue':{
   const next=n.dataset.act==='next';
   const old=up.indexOf(t,manual);if(old!==-1)up.splice(old,1);
   up.splice(next?0:manual,0,t);manual++;renderFollowing();persistLater();notify(next?tr('Дальше · ')+t.title:tr('В очереди · ')+t.title);break
  }
  case 'list':showShelves([t]);break;
  case 'remove':scope.keys=scope.keys.filter(k=>k!==t.key);write('books',books);filter();break;
  case 'search':setStage(false);$('all').click();$('query').value=t.artist;$('query').oninput();break;
  case 'card':openCard(t);break;
  case 'save':openDownloads(t);break
 }
});
function addTo(b){
 b.keys=[...new Set(b.keys.concat(addTargets.map(t=>t.key)))];write('books',books);
 $('shelves').close();if(scope===b)filter();notify(tr('Добавлено в «')+b.name+'»')
}
function showShelves(targets=[]){
 $('shelfWrapped').hidden=targets.length>0;
 addTargets=targets;
 const add=targets.length>0;
 $('shelfTitle').textContent=add?tr('В плейлист · ')+targets.length:tr('Плейлисты');
 const pane=$('shelfRows');pane.replaceChildren();
 const group=(txt,group)=>{
  if(!group.length)return;
  if(txt)pane.append(el('h3','',txt));
  for(const b of group){
   const line=el('div','row shelf');
   const go=el('button','grow');go.innerHTML=ico(b.history?'history':'list');
   go.append(el('span','grow el',b.name),el('span','qty',fmt((b.history?sessions:b.keys).length)));
   go.onclick=()=>add?addTo(b):browseShelf(b);line.append(go);
   if(books.includes(b)&&!add)line.append(control('pencil',tr('Изменить'),()=>{
    editing=b;$('newName').value=b.name;$('deleteList').textContent=tr('Удалить плейлист');$('changeList').showModal()
   }));
   pane.append(line)
  }
 };
 if(!add)group('',[historyList]);
 group(tr('Мои плейлисты'),books);
 if(!add)group(tr('Коллекции ')+gameKind,sets);
 if(!books.length)pane.append(el('p','noBooks',tr('Создай первый плейлист. Добавлять треки можно через меню ••• или правой кнопкой мыши.')));
 $('listName').value='';if(!$('shelves').open)$('shelves').showModal()
}
on('lists',()=>showShelves());on('listMany',()=>showShelves([...selected]));
$('createList').onsubmit=e=>{
 e.preventDefault();const name=$('listName').value.trim();if(!name)return;
 const book={name,keys:[],id:crypto.randomUUID()};books.push(book);write('books',books);
 if(addTargets.length)addTo(book);else showShelves()
};
$('editList').onsubmit=e=>{
 e.preventDefault();const name=$('newName').value.trim();if(!name)return;
 editing.name=name;write('books',books);libraryTitle();$('changeList').close();showShelves()
};
on('deleteList',()=>{
 if($('deleteList').textContent===tr('Удалить плейлист')){$('deleteList').textContent=tr('Подтвердить удаление');return}
 books=books.filter(b=>b!==editing);write('books',books);if(scope===editing)$('all').click();$('changeList').close();showShelves()
});
on('saveOpen',()=>openDownloads(current));
on('mini',()=>post('mini'));
function setSleep(val){
 sleepAt=val==='end'?-1:val?Date.now()+val*60000:0;
 $('sleep').classList.toggle('enabled',!!sleepAt);$('timer').close();timerLabel()
}
function timerLabel(){
 const txt=sleepAt>0?tr('Осталось ')+clock(Math.max(0,(sleepAt-Date.now())/1000)):sleepAt===-1?tr('Пауза в конце трека'):tr('Таймер выключен');
 $('remaining').textContent=txt;$('sleep').title=sleepAt?txt:tr('Таймер сна');$('noTimer').disabled=!sleepAt;
 if(sleepAt>0&&Date.now()>=sleepAt){player.pause();wantPlay=false;setSleep(0)}
}
setInterval(()=>{if(sleepAt||$('timer').open)timerLabel()},1000);on('sleep',()=>{timerLabel();$('timer').showModal()});on('noTimer',()=>setSleep(0));
$$('[data-delay]').forEach(b=>b.onclick=()=>setSleep(b.dataset.delay));
const themes={
 'rose':['Сакура','#ff91b5','#101014','#1b191f'],
 'iris':['Ирис','#b69aff','#12111b','#1c1929'],
 'sea':['Лагуна','#65dccb','#0d1418','#132228'],
 'coal':['Графит','#f0f0f3','#101113','#1c1d20'],
 'snow':['Фарфор','#a14375','#f5f4f7','#eeebf1'],
 'auto':['Из обложки','#eaa480','#101115','#191a1f'],
 'winter':['Новый год','#ff828b','#0b151d','#16242f'],
 'miku':['Мику','#50e5da','#091317','#11222b'],
 'teto':['Тето','#ff6279','#170e15','#281621']
};
let accentAuto='#ff87b1',paletteFrame=0,artworkTimer=0;
function themeApply(){
 const key=store.theme||'rose',choice=themes[key]||themes.rose,light=key==='snow';
 const doc=document.documentElement;
 // Change all inherited colors together, without repainting every row for each frame.
 if(doc.dataset.theme&&(doc.dataset.theme!==key||(key==='auto'&&doc.style.getPropertyValue('--pink')!==accentAuto))){
  doc.classList.add('recoloring');cancelAnimationFrame(paletteFrame);
  paletteFrame=requestAnimationFrame(()=>{
   paletteFrame=requestAnimationFrame(()=>doc.classList.remove('recoloring'))
  })
 }
 if(doc.dataset.theme!==key)for(const button of $$('.brandMark'))button.replaceChildren(themeIcon(key));
 doc.dataset.theme=key;doc.dataset.shape=store.shape||'wide';
 doc.classList.toggle('light',light);
 for(const [k,v] of Object.entries({'--pink':key==='auto'?accentAuto:choice[1],'--base':choice[2],'--surface':choice[3]}))doc.style.setProperty(k,v);
 for(const b of $$('[data-theme-key]')){
  const active=b.dataset.themeKey===key;
  b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))
 }
 for(const b of $$('[data-shape]')){
  const active=b.dataset.shape===doc.dataset.shape;
  b.classList.toggle('chosen',active);b.setAttribute('aria-pressed',String(active))
 }
 $('haze').hidden=!$('ambient').checked;$('spectrum').hidden=!$('spectrumToggle').checked;
 window.dispatchEvent(new Event('aoi-display'))
}
async function artReady(blob,rev){
 // Drawing a large HTMLImageElement to a CPU canvas may synchronously decode it again.
 // Let WebView2 resize the compressed source asynchronously before reading any pixels.
 const w=image.naturalWidth,h=image.naturalHeight;
 const scale=Math.min(1,256/Math.min(w,h),768/Math.max(w,h));
 let bitmap;
 try{
  bitmap=await createImageBitmap(blob,{
   resizeWidth:Math.max(1,Math.round(w*scale)),resizeHeight:Math.max(1,Math.round(h*scale))
  })
 }catch{
  // Some image codecs may be supported only by the image element.
  if(rev!==artRevision)return
 }
 if(rev!==artRevision){bitmap?.close();return}
 const source=bitmap||image,sw=bitmap?.width||w,sh=bitmap?.height||h,d=Math.min(sw,sh);
 const ctx=$('sample').getContext('2d',{willReadFrequently:true});
 const pic=$('recordLabel'),label=pic.getContext('2d',{willReadFrequently:true});
 ctx.clearRect(0,0,32,24);ctx.drawImage(source,0,0,32,24);
 label.clearRect(0,0,pic.width,pic.height);
 label.drawImage(source,(sw-d)/2,(sh-d)/2,d,d,0,0,pic.width,pic.height);
 bitmap?.close();
 accentAuto=themes.auto[1];
 const a=ctx.getImageData(0,0,32,24).data;let best=0;
 for(let i=0;i<a.length;i+=4){
  const rgb=[a[i],a[i+1],a[i+2]],max=Math.max(...rgb),min=Math.min(...rgb),score=(max-min)*(.55+max/520);
  if(score<=best)continue;best=score;
  const amount=Math.max(.35,Math.min(.62,(155-min)/235));
  accentAuto='rgb('+rgb.map(v=>Math.round(v+(255-v)*amount)).join(',')+')'
 }
 ambientArt(a,accentAuto);
 if(store.theme==='auto')themeApply();
 const meta=navigator.mediaSession?.metadata;
 if(!meta)return;
 const valid=()=>rev===artRevision&&navigator.mediaSession?.metadata===meta;
 // Keep Windows media controls up to date without encoding JPEGs during the crossfade.
 artworkTimer=setTimeout(()=>{
  if(!valid())return;
  pic.toBlob(blob=>{
   if(!blob||!valid())return;
   const reader=new FileReader();
   reader.onload=()=>{if(valid())meta.artwork=[{src:reader.result,sizes:'256x256',type:'image/jpeg'}]};
   reader.readAsDataURL(blob)
  },'image/jpeg',.84)
 },390);
}
for(const [k,[name,color,bg,surf]] of Object.entries(themes)){
 const btn=el('button','swatch');btn.dataset.themeKey=k;
 btn.classList.toggle('portrait',portraits.has(k));btn.style.setProperty('--swatch',color);
 const art=el('span','paint');art.style.background=k==='auto'?'linear-gradient(125deg,#d8769f,#908ae1,#74ceb9)':('linear-gradient(115deg,'+bg+' 48%,'+surf+' 49%)');
 art.style.color=color;art.append(themeIcon(k));btn.append(art,el('span','caption',tr(name)));
 btn.onclick=()=>{store.theme=k;themeApply()};$('swatches').append(btn)
}
$$('[data-shape]').forEach(b=>b.onclick=()=>{store.shape=b.dataset.shape;themeApply()});
for(const k of ['remember','autonext','ambient','spectrumToggle']){
 $(k).checked=read(k,true);$(k).onchange=()=>{write(k,$(k).checked);themeApply()}
}
on('theme',()=>$('themes').showModal());
onBrand();
let pendingNext=false;
function exportView(){return $('viewer').open}
 $('viewer').addEventListener('close',()=>{
 if(pendingNext&&!exportView()){pendingNext=false;if(player.ended)ended()}
});
$('tray').checked=read('tray',false);
$('tray').onchange=()=>{write('tray',$('tray').checked);post('tray',{value:$('tray').checked})};
$('tray').onchange();
let loopA=null,loopB=null,loopTimer;
function resetLoop(){
 clearInterval(loopTimer);loopA=loopB=null;$('markA').hidden=$('markB').hidden=true
}
function markLoop(at,side){
 if(!ready||!player.duration)return;
 if(side==='a'||!side&&loopA===null){
  resetLoop();loopA=at;
  $('markA').hidden=false;$('markA').style.left=(at/player.duration*100)+'%';
  notify(tr('Начало фрагмента · ')+clock(at)+tr('. Поставь вторую метку правым кликом или клавишей ]'));return
 }
 if(side==='b'||loopB===null){
  if(loopA===null)loopA=0;
  if(Math.abs(at-loopA)<.4){notify(tr('Выбери фрагмент длиннее 0,4 секунды'));return}
  loopB=Math.max(at,loopA);loopA=Math.min(at,loopA);
  $('markA').hidden=$('markB').hidden=false;
  $('markA').style.left=loopA/player.duration*100+'%';$('markB').style.left=loopB/player.duration*100+'%';
  player.currentTime=loopA;clearInterval(loopTimer);
  loopTimer=setInterval(()=>{if(!player.paused&&(player.currentTime>=loopB||player.currentTime<loopA-.1))player.currentTime=loopA},24);
  notify(tr('Повтор ')+clock(loopA)+' — '+clock(loopB)+tr(' · Esc для отмены'));return
 }
 resetLoop();notify(tr('Повтор фрагмента выключен'))
}
function pointerTime(e){const bounds=$('seek').getBoundingClientRect();return Math.max(0,Math.min(1,(e.clientX-bounds.left)/bounds.width))*player.duration}
$('seek').oncontextmenu=e=>{e.preventDefault();markLoop(pointerTime(e))};
$('seek').onpointermove=e=>{
 if(!ready||!player.duration)return;
 const pos=pointerTime(e),pop=$('peek');pop.textContent=clock(pos);pop.style.left=pos/player.duration*100+'%';pop.hidden=false
};
$('seek').onpointerleave=()=>$('peek').hidden=true;
themeApply();

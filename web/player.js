'use strict';
const read=(key,d)=>{try{return JSON.parse(store[key])??d}catch{return d}};
const write=(k,v)=>{try{store[k]=JSON.stringify(v)}catch{notify('Локальное хранилище заполнено.',true)}};
let byKey=new Map(),sets=[],scope=null,up=[],before=[],order=[],manual=0,repeat=Number(store.repeat||0),shuffle=read('shuffle',false);
let books=read('books',[]),sessions=read('recent',[]),covers=read('art',{}),addTargets=[],editing,menuTarget;
var timeTimer;let startAt=0,persistTimer,sleepAt=0,queueLimit=50,previousRoot;
const historyList={name:'История',history:true};
function scheduleTimes(){
 clearTimeout(timeTimer);
 timeTimer=setTimeout(()=>{
  for(const [i] of visible){
   const t=shown[i];if(!t||!t.hasAudio||t.duration||t.checking)continue;
   t.checking=true;
   fetch('http://beats.localhost/time/'+version+'/'+t.id).then(r=>r.ok?r.json():0).then(length=>{
    if(!length||t.duration)return;t.duration=length;
    const time=visible.get(shown.indexOf(t))?.querySelector('time');if(time){time.textContent=clock(length);time.title='Длительность трека'}
   }).catch(()=>{})
  }
 },320)
}
function initLibrary(db){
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
 setText('section',scope?.name||'Медиатека');$('lists').classList.toggle('on',!!scope&&!scope.game);$('collections').classList.toggle('on',!!scope?.game);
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
 const i=shown.indexOf(t);if(i<0)return;
 if(i*rh<scrollEl.scrollTop||(i+1)*rh>scrollEl.scrollTop+scrollEl.clientHeight)scrollEl.scrollTop=Math.max(0,i*rh-rh*2)
}
function randomized(list){
 const a=list.slice();
 for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a
}
function resetQueue(t){
 order=shown.filter(x=>x.hasAudio);const idx=order.indexOf(t);
 up=shuffle?randomized(order.filter(a=>a!==t)):order.slice(idx+1);manual=0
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
 resetLoop();
 if(!t)return;
 post('title',{text:(t.artist+' — '+t.title).slice(0,200)});
 if('mediaSession' in navigator)navigator.mediaSession.metadata=new MediaMetadata({artist:t.artist,title:t.title,album:gameKind});
 if(why==='resume'&&$('remember').checked){const pos=read('pos',{});if(pos.key===t.key)startAt=pos.time}
 $('queue').title=fmt(up.length)+' в очереди';
 if($('lineup').open)queueDraw();trackInStage()
}
function move(step,autoplay=!player.paused,auto=false){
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
 if(repeat===2){player.currentTime=0;playNow();return}
 if($('autonext').checked)move(1,true,true)
}
function paintModes(){
 $('shuffle').classList.toggle('enabled',shuffle);$('shuffle').title=shuffle?'Вернуть порядок списка':'Перемешать очередь';
 $('repeat').classList.toggle('enabled',repeat>0);$('repeat').classList.toggle('one',repeat===2);
 $('repeat').title=['Повтор выключен','Повтор списка','Повтор трека'][repeat];
}
on('repeat',()=>{repeat=(repeat+1)%3;store.repeat=repeat;paintModes();notify($('repeat').title)});
on('shuffle',()=>{
 shuffle=!shuffle;write('shuffle',shuffle);
 const pending=up.slice(0,manual),tail=up.slice(manual);
 const index=new Map(order.map((t,i)=>[t,i])),pos=order.indexOf(current);
 const rank=t=>((index.get(t)??0)-pos+order.length)%Math.max(1,order.length);
 if(shuffle){
  const rest=order.filter(t=>t!==current&&!pending.includes(t));up=pending.concat(randomized(rest))
 }else up=pending.concat(tail.sort((a,b)=>rank(a)-rank(b)));
 paintModes();renderFollowing();persistLater();notify(shuffle?'Случайный порядок включён':'Треки по порядку')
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
 if(t.pics.length||t.scanArt){const img=el('img','');img.alt='';img.onerror=()=>img.remove();img.src='http://beats.localhost/thumb/'+version+'/'+t.id+'/'+(artIndex.get(t.id)||0);pic.append(img)}
 const label=el('div','grow');label.append(el('strong','el',t.title),el('small','el',t.artist));
 line.append(pic,label);if(header)line.classList.add('nowItem');return line
}
function queueDraw(){
 $('queueNow').replaceChildren(item(current,true));$('upcoming').textContent=up.length?'Дальше · '+fmt(up.length):'Очередь пуста';
 $('moreQueue').hidden=up.length<=queueLimit;$('clearQueue').hidden=!up.length;
 const pane=$('queueRows');const y=pane.scrollTop;pane.replaceChildren();
 function swap(i,j){
  if(j<0||j>=up.length)return;
  [up[i],up[j]]=[up[j],up[i]];queueDraw()
 }
 up.slice(0,queueLimit).forEach((t,i)=>{
  const line=item(t);line.querySelector('.grow').onclick=line.querySelector('.miniArt').onclick=()=>{
   up.splice(i,1);if(i<manual)manual--;pick(t,true,'next');follow(t)
  };
  const top=control('up','Поднять',()=>swap(i,i-1)),down=control('down','Опустить',()=>swap(i,i+1));
  top.disabled=i===0;down.disabled=i===up.length-1;
  line.append(top,down,control('close','Убрать',()=>{up.splice(i,1);if(i<manual)manual--;queueDraw()}));
  pane.append(line)
 });
 pane.scrollTop=y;persistLater();renderFollowing()
}
on('queue',()=>{queueLimit=40;queueDraw();$('lineup').showModal();$('queueRows').scrollTop=0});
on('moreQueue',()=>{queueLimit+=50;queueDraw()});
on('clearQueue',()=>{up=[];manual=0;queueDraw()});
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
   up.splice(next?0:manual,0,t);manual++;renderFollowing();persistLater();notify(next?'Дальше · '+t.title:'В очереди · '+t.title);break
  }
  case 'list':showShelves([t]);break;
  case 'remove':scope.keys=scope.keys.filter(k=>k!==t.key);write('books',books);filter();break;
  case 'search':setStage(false);$('all').click();$('query').value=t.artist;$('query').oninput();break;
  case 'save':if(t!==current)pick(t);$('saveOpen').click();break
 }
});
function addTo(b){
 b.keys=[...new Set(b.keys.concat(addTargets.map(t=>t.key)))];write('books',books);
 $('shelves').close();if(scope===b)filter();notify('Добавлено в «'+b.name+'»')
}
function showShelves(targets=[]){
 addTargets=targets;
 const add=targets.length>0;
 $('shelfTitle').textContent=add?'В плейлист · '+targets.length:'Плейлисты';
 const pane=$('shelfRows');pane.replaceChildren();
 const group=(txt,group)=>{
  if(!group.length)return;
  if(txt)pane.append(el('h3','',txt));
  for(const b of group){
   const line=el('div','row shelf');
   const go=el('button','grow');go.innerHTML=ico(b.history?'history':'list');
   go.append(el('span','grow el',b.name),el('span','qty',fmt((b.history?sessions:b.keys).length)));
   go.onclick=()=>add?addTo(b):browseShelf(b);line.append(go);
   if(books.includes(b)&&!add)line.append(control('pencil','Изменить',()=>{
    editing=b;$('newName').value=b.name;$('deleteList').textContent='Удалить плейлист';$('changeList').showModal()
   }));
   pane.append(line)
  }
 };
 if(!add)group('',[historyList]);
 group('Мои плейлисты',books);
 if(!add)group('Коллекции '+gameKind,sets);
 if(!books.length)pane.append(el('p','noBooks','Создай первый плейлист. Добавлять треки можно через меню ••• или правой кнопкой мыши.'));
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
 if($('deleteList').textContent==='Удалить плейлист'){$('deleteList').textContent='Подтвердить удаление';return}
 books=books.filter(b=>b!==editing);write('books',books);if(scope===editing)$('all').click();$('changeList').close();showShelves()
});
on('saveOpen',()=>{$('exportTrack').replaceChildren(item(current,true));$('downloads').showModal()});
on('mini',()=>post('mini'));
function setSleep(val){
 sleepAt=val==='end'?-1:val?Date.now()+val*60000:0;
 $('sleep').classList.toggle('enabled',!!sleepAt);$('timer').close();timerLabel()
}
function timerLabel(){
 const txt=sleepAt>0?'Осталось '+clock(Math.max(0,(sleepAt-Date.now())/1000)):sleepAt===-1?'Пауза в конце трека':'Таймер выключен';
 $('remaining').textContent=txt;$('sleep').title=sleepAt?txt:'Таймер сна';$('noTimer').disabled=!sleepAt;
 if(sleepAt>0&&Date.now()>=sleepAt){player.pause();wantPlay=false;setSleep(0)}
}
setInterval(timerLabel,1000);on('sleep',()=>{timerLabel();$('timer').showModal()});on('noTimer',()=>setSleep(0));
$$('[data-delay]').forEach(b=>b.onclick=()=>setSleep(b.dataset.delay));
const themes={
 'rose':['Сакура','#ff86af','#121116','#1b191f'],
 'iris':['Ирис','#b69aff','#12111b','#1c1929'],
 'sea':['Лагуна','#65dccb','#0d1418','#132228'],
 'coal':['Графит','#f0f0f3','#101113','#1c1d20'],
 'snow':['Фарфор','#a14375','#f5f4f7','#eeebf1'],
 'auto':['Из обложки','#eaa480','#101115','#191a1f']
};
let accentAuto='#ff87b1';
function themeApply(){
 const key=store.theme||'rose',choice=themes[key]||themes.rose,light=key==='snow';
 const doc=document.documentElement;
 doc.dataset.theme=key;doc.dataset.shape=store.shape||'wide';
 doc.classList.toggle('light',light);
 for(const [k,v] of Object.entries({'--pink':key==='auto'?accentAuto:choice[1],'--base':choice[2],'--surface':choice[3]}))doc.style.setProperty(k,v);
 $$('[data-theme-key]').forEach(n=>n.classList.toggle('active',n.dataset.themeKey===key));
 $$('[data-shape]').forEach(n=>n.classList.toggle('chosen',n.dataset.shape===doc.dataset.shape));
 $('haze').hidden=!$('ambient').checked;$('spectrum').hidden=!$('spectrumToggle').checked
}
function artReady(){
 const ctx=$('sample').getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,32,24);
 const a=ctx.getImageData(0,0,32,24).data;let best=0;
 for(let i=0;i<a.length;i+=4){
  const rgb=[a[i],a[i+1],a[i+2]],max=Math.max(...rgb),min=Math.min(...rgb),score=(max-min)*(.55+max/520);
  if(score<=best)continue;best=score;
  const amount=Math.max(.35,Math.min(.62,(155-min)/235));
  accentAuto='rgb('+rgb.map(v=>Math.round(v+(255-v)*amount)).join(',')+')'
 }
 if(store.theme==='auto')themeApply();
 if(navigator.mediaSession?.metadata){
  const pic=document.createElement('canvas');pic.width=pic.height=384;
  const d=Math.min(image.naturalWidth,image.naturalHeight);
  pic.getContext('2d').drawImage(image,(image.naturalWidth-d)/2,(image.naturalHeight-d)/2,d,d,0,0,384,384);
  navigator.mediaSession.metadata.artwork=[{src:pic.toDataURL('image/jpeg',.84),sizes:'384x384',type:'image/jpeg'}]
 }
}
for(const [k,[name,color,bg,surf]] of Object.entries(themes)){
 const btn=el('button','swatch');btn.dataset.themeKey=k;
 const art=el('span','paint');art.style.background=k==='auto'?'linear-gradient(125deg,#d8769f,#908ae1,#74ceb9)':('linear-gradient(115deg,'+bg+' 48%,'+surf+' 49%)');
 art.style.color=color;art.innerHTML=ico('wave');btn.append(art,el('span','',name));
 btn.onclick=()=>{store.theme=k;themeApply()};$('swatches').append(btn)
}
$$('[data-shape]').forEach(b=>b.onclick=()=>{store.shape=b.dataset.shape;themeApply()});
for(const k of ['remember','autonext','ambient','spectrumToggle']){
 $(k).checked=read(k,true);$(k).onchange=()=>{write(k,$(k).checked);themeApply()}
}
on('theme',()=>$('themes').showModal());
let pendingNext=false;
function exportView(){return ['editor','downloads','viewer'].some(k=>$(k).open)}
for(const id of ['editor','downloads','viewer'])$(id).addEventListener('close',()=>{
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
  notify('Начало фрагмента · '+clock(at)+'. Поставь вторую метку правым кликом или клавишей ]');return
 }
 if(side==='b'||loopB===null){
  if(loopA===null)loopA=0;
  if(Math.abs(at-loopA)<.4){notify('Выбери фрагмент длиннее 0,4 секунды');return}
  loopB=Math.max(at,loopA);loopA=Math.min(at,loopA);
  $('markA').hidden=$('markB').hidden=false;
  $('markA').style.left=loopA/player.duration*100+'%';$('markB').style.left=loopB/player.duration*100+'%';
  player.currentTime=loopA;clearInterval(loopTimer);
  loopTimer=setInterval(()=>{if(!player.paused&&(player.currentTime>=loopB||player.currentTime<loopA-.1))player.currentTime=loopA},24);
  notify('Повтор '+clock(loopA)+' — '+clock(loopB)+' · Esc для отмены');return
 }
 resetLoop();notify('Повтор фрагмента выключен')
}
function pointerTime(e){const bounds=$('seek').getBoundingClientRect();return Math.max(0,Math.min(1,(e.clientX-bounds.left)/bounds.width))*player.duration}
$('seek').oncontextmenu=e=>{e.preventDefault();markLoop(pointerTime(e))};
$('seek').onpointermove=e=>{
 if(!ready||!player.duration)return;
 const pos=pointerTime(e),pop=$('peek');pop.textContent=clock(pos);pop.style.left=pos/player.duration*100+'%';pop.hidden=false
};
$('seek').onpointerleave=()=>$('peek').hidden=true;
themeApply();

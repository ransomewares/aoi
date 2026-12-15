'use strict';
const $=id=>document.getElementById(id), $$=sel=>[...document.querySelectorAll(sel)];
const paths={
 user:'M20 21v-2a6 6 0 00-6-6h-4a6 6 0 00-6 6v2 M16 7a4 4 0 11-8 0 4 4 0 118 0',
 lyrics:'M4 5h16M4 10h12M4 15h8M4 20h6M20 13v5a2.5 2.5 0 11-2.5-2.5H20M20 13l2-1',
 stack:'M3 7l9-4 9 4-9 4-9-4z M3 12l9 4 9-4M3 17l9 4 9-4',

 mini:'M5 4h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2z M12 11h6v6h-6z',
 palette:'M12 3a9 9 0 000 18c1.7 0 2.7-1.6 1.8-3.1-1.2-2 .2-3.5 2-3.5H18c5.8 0 4.1-11.4-6-11.4z M7 12h.2M10 8h.2M15 8h.2M17 11h.2',
 wave:'M3 10v4m4-8v12m5-15v18m5-13v8m4-6v4',
 moon:'M21 13A9 9 0 1111 3a7.5 7.5 0 0010 10Z',
 queue:'M3 6h17M3 12h9M3 18h8M16 11l6 4-6 4Z',
 list:'M3 5h10M3 11h8M3 17h6M18 16V4l4 2 M18 16a3 3 0 11-6 0 3 3 0 016 0Z',
 dots:'M4 12h.7m6.9 0h.7m6.9 0h.7',
 plus:'M5 12h14M12 5v14',
 repeat:'M17 2l4 4-4 4M3 11V9a3 3 0 013-3h14M7 22l-4-4 4-4m14-1v2a3 3 0 01-3 3H4',
 knobs:'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0m7 10a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0',
 eq:'M4 4v7m0 4v5M12 4v2m0 4v10M20 4v10m0 4v2M2 13h4m4-5h4m4 8h4',
 up:'M6 15l6-6 6 6',pencil:'M4 16L17 3l4 4L8 20l-5 1Z M14 6l4 4',
 history:'M3 5v5h5M3 10a9 9 0 119 11 9 9 0 01-8-5 M12 7v5l4 2',

 folder:'M3 6a2 2 0 012-2h5l2 2h7a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V6Z M3 10h18',
 gear:'M10 3l.4-1h3.2l.8 2.5 2 .9 2.4-1.2 2.1 2.4-1.2 2.3.8 2 2.1.8v2.8l-2.6.7-.9 1.9 1 2.2-2.4 2-2.2-1.4-2 .6-.8 2.1h-3l-.7-2.5-2-.9-2.1 1-2.1-2.3 1.2-2.3-.8-2-2-.8v-3l2.5-.7 1-1.8L4 5.2 6.4 3l2 .9z M15.7 12a3.7 3.7 0 11-7.4 0 3.7 3.7 0 017.4 0',
 refresh:'M21 4v6h-6 M3 20v-6h6 M20 9A8.5 8.5 0 005 6l-2 2 M4 15a8.5 8.5 0 0015 3l2-2',
 select:'M10 4H6a3 3 0 00-3 3v11a3 3 0 003 3h11a3 3 0 003-3v-6 M8 11l4 4L21 5',
 search:'M18 10.5a7.5 7.5 0 11-15 0 7.5 7.5 0 0115 0 M16 16l5 5',
 heart:'M20.7 5.6a5.6 5.6 0 00-7.9 0l-.8.8-.8-.8a5.6 5.6 0 00-7.9 7.9l7.8 7.3a1.3 1.3 0 001.8 0l7.8-7.3a5.6 5.6 0 000-7.9Z',
 sort:'M8 5h13M8 10h10M8 15h6M3 4v16l3-3M3 20l-2-3',
 down:'M6 9l6 6 6-6',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',close:'M6 6l12 12M18 6L6 18',
 check:'M4 13l5 5L20 6',
 download:'M12 3v12m-5-5 5 5 5-5M3 15v4a2 2 0 002 2h14a2 2 0 002-2v-4',
 disc:'M22 12a10 10 0 11-20 0 10 10 0 0120 0M15 12a3 3 0 11-6 0 3 3 0 016 0M5.5 12a7 7 0 016-6.5M18.5 12a7 7 0 01-6.5 6.5',
 expand:'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',
 prev:'M5 5v14M19 5L8.5 12 19 19Z',next:'M19 5v14M5 5l10.5 7L5 19Z',play:'M7 4.8v14.4a1 1 0 001.55.84l11.1-7.2a1 1 0 000-1.68l-11.1-7.2a1 1 0 00-1.55.84Z',pause:'M6 5h3v14H6zM15 5h3v14h-3z',
 volume:'M3 9h4l5-4v14l-5-4H3z M16 9a5 5 0 010 6 M19 6a9 9 0 010 12',
 quiet:'M3 9h4l5-4v14l-5-4H3z M16 10l5 5M21 10l-5 5',
 shuffle:'M3 6h2c5 0 8 12 13 12h3m-3-3 3 3-3 3 M3 18h2c1.7 0 3.4-1.6 5-3.6 M14 9.6C15.5 7.4 17 6 18 6h3m-3-3 3 3-3 3',
 image:'M5 3h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2ZM3 17l5-5 4 4 5-6 4 5 M10.5 8A1.5 1.5 0 117.5 8a1.5 1.5 0 013 0',
 crop:'M6 2v14a2 2 0 002 2h14M2 6h14a2 2 0 012 2v14',
 zoom:'M18 10.5a7.5 7.5 0 11-15 0 7.5 7.5 0 0115 0 M16 16l5 5 M7.5 10.5h6M10.5 7.5v6',
 alert:'M12 8v5m0 4h.01M22 12a10 10 0 11-20 0 10 10 0 0120 0'
};
const ico=name=>'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path '+(['play','prev','next','pause'].includes(name)?'fill="currentColor" ':'')+'d="'+paths[name]+'"/></svg>';
$$('[data-icon]').forEach(n=>n.insertAdjacentHTML('afterbegin',ico(n.dataset.icon)));
const post=(type,data={})=>window.__TAURI__.core.invoke('message',{msg:{type,...data}}).catch(e=>notify(String(e),true));
const on=(id,fn)=>$(id).onclick=fn;
const perUser=new Set(['favs','books','theme','shape','syncState','recent','art','pos']);
const storageKey=k=>perUser.has(k)&&localStorage.aoiActive?'user.'+localStorage.aoiActive+'.'+k:k;
const store=new Proxy({},{
 get:(_,k)=>localStorage[storageKey(k)],
 set:(_,k,v)=>{localStorage.setItem(storageKey(k),String(v));if(['favs','books','theme','shape'].includes(k))window.aoiChanged?.();return true}
}), player=$('audio'), image=$('image'), scrollEl=$('scroll');
const fmt=n=>n.toLocaleString('ru-RU'), clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const el=(tag,c,txt)=>{const a=document.createElement(tag);a.className=c;if(txt!=null)a.textContent=txt;return a};
const setText=(id,text)=>{$(id).textContent=text;$(id).title=text};
const norm=s=>s.normalize('NFKD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/ё/g,'е');
let rows=[],shown=[],current,version=0,root='',onlyFav=false,multi=false,selected=new Set(),artIndex=new Map(),saving=false,loading=true;
let fav=new Set(JSON.parse(store.favs||'[]')),sort=store.sort||'played',cover=store.cover||'square';
let toastTimer;
function notify(msg,error=false,show=false){
 const toast=$('toast'),parent=document.querySelector('dialog[open]')||document.body;
 parent.append(toast);$('feedback').textContent=msg;$('reveal').hidden=!show;
 $('notice').innerHTML=ico(error?'alert':'check');$('notice').className=error?'bad':'';
 toast.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.hidden=true,error?9500:5200);
}
on('dismiss',()=>$('toast').hidden=true);
for(const id of ['reveal','open'])on(id,()=>post('show'));
on('settings',()=>{$('prefs').showModal();post('config')});
on('licenses',async()=>{$('legal').textContent=await (await fetch('/Notices.txt')).text();$('credits').showModal()});
for(const [id,type] of Object.entries({refresh:'load',retry:'load',choose:'source',changeSource:'source',changeFolder:'folder',auto:'auto',cancel:'cancel'}))on(id,()=>post(type));
$$('dialog').forEach(d=>{
 d.querySelector('.exit').onclick=()=>d.close();
 d.onclick=e=>{if(e.target===d && (e.offsetX<0||e.offsetY<0||e.offsetX>d.clientWidth||e.offsetY>d.clientHeight))d.close()};
 d.onclose=()=>{if(d.contains($('toast')))$('toast').hidden=true};
});
function hideMenus(){$$('.menu').forEach(n=>n.hidden=true)}
for(const [id,target] of [['sort','options'],['coverMenu','covers'],['downloadMany','batchMenu']])on(id,e=>{e.stopPropagation();const open=$(target).hidden;hideMenus();$(target).hidden=!open});
document.addEventListener('click',hideMenus);
function prefs(){
 $$('[data-cover]').forEach(b=>b.classList.toggle('chosen',cover===b.dataset.cover));
 $('mp3').title=cover==='none'||!current?.pics.length?'Без обложки':cover==='full'?'С обложкой из целого фона':'С квадратной обложкой из фона';
 $$('[data-sort]').forEach(b=>{b.classList.toggle('chosen',sort===b.dataset.sort);if(sort===b.dataset.sort)$('sortText').textContent=b.textContent});
}
$$('[data-cover]').forEach(b=>b.onclick=()=>{cover=store.cover=b.dataset.cover;prefs()});
const compare=new Intl.Collator('ru',{numeric:true,sensitivity:'base'}).compare;
function sortRows(){
 const comp=sort==='artist'||sort==='title'?(a,b)=>compare(a[sort],b[sort]):(a,b)=>b[sort]-a[sort]||b.added-a.added;
 rows.sort(comp);prefs();filter();
}
$$('[data-sort]').forEach(b=>b.onclick=()=>{sort=store.sort=b.dataset.sort;sortRows()});
function filter() {
 const words=norm($('query').value.trim().replace(/https?:\/\/osu\.ppy\.sh\/(?:beatmapsets|beatmaps|s|b)\/(\d+).*/i,'$1')).split(/\s+/);
 shown=scopeRows().filter(t=>(!onlyFav||fav.has(t.key))&&words.every(w=>t.search.includes(w)));
 $('total').textContent=fmt(shown.length);
 $('empty').hidden=!!shown.length;scrollEl.hidden=!shown.length;
 const noFav=onlyFav&& !words[0];
 $('empty').querySelector('strong').textContent=noFav?'Здесь будет избранное':'Ничего не нашлось';
 $('empty').querySelector('p').textContent=noFav?'Нажми на сердечко рядом с треком, чтобы добавить его сюда.':'Попробуй другое название или ID карты.';
 scrollEl.scrollTop=0;render(true);selection();
}
on('clear',()=>{$('query').value='';$('query').oninput();$('query').focus()});
$('query').oninput=()=>{$('clear').hidden=!$('query').value;filter()};
for(const id of ['all','faves'])on(id,()=>{
 scope=null;libraryTitle();onlyFav=id==='faves';$('faves').classList.toggle('on',onlyFav);$('all').classList.toggle('on',!onlyFav);filter()
});
function like(t) {
 if(!fav.has(t.key)&&current===t)motion($('like'),[{transform:'scale(1)'},{transform:'scale(1.28) rotate(-8deg)',offset:.42},{transform:'scale(.96)',offset:.74},{transform:'scale(1)'}],380);
 if(fav.has(t.key))fav.delete(t.key);else fav.add(t.key);
 store.favs=JSON.stringify([...fav]);paintHeart();
 if(onlyFav)filter();else render(true);
}
function paintHeart(){
 const on=fav.has(current?.key);$('like').classList.toggle('liked',on);$('like').title=on?'Убрать из избранного':'В избранное';
}
on('like',()=>like(current));
function selection(){
 $('batch').hidden=!multi;$('listMany').disabled=!selected.size;
 $('select').classList.toggle('active',multi);
 $('select').innerHTML=ico(multi?'close':'select')+(multi?'Отмена':'Выбрать');
 $('batchCount').textContent='Выбрано '+fmt(selected.size);
 $('downloadMany').disabled=selected.size===0||saving;
 $('checkAll').innerHTML=ico('select')+(shown.length&&shown.every(t=>selected.has(t))?'Снять все':'Все');
}
function chooseMode(value){multi=value;selected.clear();selection();render(true)}
on('select',()=>chooseMode(!multi));
on('checkAll',()=>{let all=shown.every(t=>selected.has(t));shown.forEach(t=>all?selected.delete(t):selected.add(t));selection();render(true)});
function trackRow(t){
 const active=t===current;
 const row=el('div','track'+(active?' current':''));
 row.setAttribute('role','option');row.setAttribute('aria-selected',active);
 row.title=t.artist+' — '+t.title+' · '+t.mapper+(t.variant?' · '+t.variant:'')+(t.setId>0?' · #'+t.setId:'');
 if(multi){
  const check=el('button','check'+(selected.has(t)?' checked':''));check.title='Выбрать';
  if(selected.has(t))check.innerHTML=ico('check');row.append(check);
 }
 const thumb=el('div','thumb');thumb.innerHTML=ico('disc');
 if(t.pics.length||t.scanArt){
  const img=new Image();img.draggable=false;img.alt='';img.onerror=()=>img.remove();img.src='http://beats.localhost/thumb/'+version+'/'+t.id+'/'+(artIndex.get(t.id)||0);thumb.append(img);
 }
 if(t.hasAudio){
  const btn=el('button','overlay');btn.title='Слушать / пауза';
  btn.innerHTML=active?'<span class="equal"><i></i><i></i><i></i><i></i></span>':ico('play');
  btn.onclick=e=>{e.stopPropagation();active?toggle():pick(t,true)};thumb.append(btn)
 }
 const detail=el('div','grow');
 detail.append(el('strong','el',t.title),el('small','el',t.artist));
 if(t.variant)detail.lastChild.append(el('span','sub','  ·  '+t.variant));
 const time=el('time','',!t.hasAudio?'Фон':t.duration?clock(t.duration):t.seconds?'≈ '+clock(t.seconds):'—');
 time.title=t.duration?'Длительность трека':'Примерная длина карты';
 const heart=el('button','icon heart'+(fav.has(t.key)?' liked':''));heart.innerHTML=ico('heart');heart.title=fav.has(t.key)?'Убрать из избранного':'В избранное';
 heart.onclick=e=>{e.stopPropagation();like(t)};
 const more=el('button','icon more');more.innerHTML=ico('dots');more.title='Меню трека';
 more.onclick=e=>{e.stopPropagation();songMenu(t,e)};row.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();songMenu(t,e)};
 row.append(thumb,detail,time,heart,more);
 row.onclick=()=>{if(multi){selected.has(t)?selected.delete(t):selected.add(t);selection();render(true)}else if(t!==current)pick(t,true);else toggle()};
 row.ondblclick=()=>{if(!multi&&t.hasAudio&&player.paused)playNow()};
 return row;
}
const visible=new Map();
let rh=76;
function render(reset=false){
 const list=$('list');
 if(reset){visible.clear();list.replaceChildren();rh=parseInt(getComputedStyle(document.documentElement).getPropertyValue('--rh'));list.style.height=(shown.length*rh)+'px'}
 let start=Math.max(0,Math.floor(scrollEl.scrollTop/rh)-2),end=Math.min(shown.length,Math.ceil((scrollEl.scrollTop+scrollEl.clientHeight)/rh)+2);
 for(const [i,row] of visible)if(i<start||i>=end){row.remove();visible.delete(i)}
 for(let i=start;i<end;i++)if(!visible.has(i)){
  const row=trackRow(shown[i]);row.style.top=i*rh+'px';visible.set(i,row);list.append(row)
 }
 if(typeof scheduleTimes==="function")scheduleTimes();
}
scrollEl.onscroll=()=>render();new ResizeObserver(()=>render(true)).observe(scrollEl);
let token=0,blobUrl='',request=null,wantPlay=false,ready=false;
function stop(){
 token++;request?.abort();wantPlay=false;ready=false;
 player.pause();player.removeAttribute('src');player.load();
 if(blobUrl)URL.revokeObjectURL(blobUrl);blobUrl='';playing(false)
}
function pick(t,autoplay=false,why='direct'){
 if(t)prepareQueue(t,why);
 stop();current=t;window.aoiLyricsChanged?.();
 selectedTrack(t,why);
 $('panel').hidden=!t;$('waiting').hidden=!!t;
 if(!t)return;
 motion($('description'),[{opacity:.18,transform:'translateY(5px)'},{opacity:1,transform:'none'}],275);
 setText('title',t.title);setText('artist',t.artist);
 $('format').textContent=t.hasAudio?t.format:'Только фон';
 $('bpm').textContent=t.bpm>0?t.bpm+' BPM':'';$('bpm').hidden=t.bpm<=0;
 setText('mapper','Карта от '+t.mapper+(t.variant?'  ·  '+t.variant:'')+(t.setId>0?'  ·  #'+t.setId:''));
 $('now').textContent='0:00';$('end').textContent=t.duration?clock(t.duration):'–:––';
 $('seek').value=0;$('seek').disabled=true;bar('seek');
 $('play').disabled=!t.hasAudio;$('mp3').disabled=!t.hasAudio||saving;
 paintHeart();prefs();showArt();render(true);
 if(t.hasAudio){
  wantPlay=autoplay;const n=token;
  setTimeout(()=>{if(n===token)loadAudio(t,n)},autoplay?0:170);
 }
}
async function loadAudio(t,n){
 try{
  request=new AbortController();
  const res=await fetch('http://beats.localhost/audio/'+version+'/'+t.id,{signal:request.signal});
  if(!res.ok)throw Error();
  const data=await res.blob();
  if(n!==token)return;
  player.src=blobUrl=URL.createObjectURL(data);ready=true;syncRate();
  if(wantPlay)playNow();requestWave();
 }catch(e){if(n===token){notify('Не удалось прочитать аудиофайл. Обнови библиотеку.',true);$('play').disabled=true;wantPlay=false}}
}
function showArt(){
 const t=current,p=artIndex.get(t.id)||0,art=t.pics[p];
 $('variants').hidden=t.pics.length<2;
 $('number').textContent=(p+1)+' / '+t.pics.length;
 $('variants').title=art?.label||'';
 image.hidden=$('expand').hidden=$('dimensions').hidden=true;
 $('banner').disabled=true;$('saveBg').disabled=!art||saving;
 $('haze').style.removeProperty('--pic');
 image.removeAttribute('src');
 if(t.scanArt){
  const v=version;
  fetch('http://beats.localhost/art/'+v+'/'+t.id).then(r=>r.ok?r.json():[]).then(pics=>{
   if(v!==version)return;t.pics=pics;t.scanArt=false;
   if(pics.length<=p)artIndex.set(t.id,0);
   if(current===t){showArt();prefs()}
  }).catch(()=>{t.scanArt=false});
  return
 }
 if(!art)return;
 const path='http://beats.localhost/image/'+version+'/'+t.id+'/'+p;
 image.onload=()=>{
   motion(image,[{opacity:.22,scale:'1.032'},{opacity:1,scale:'1'}],430);
   image.hidden=$('expand').hidden=$('dimensions').hidden=false;artReady();
   $('banner').disabled=saving;
   $('dimensions').textContent=image.naturalWidth+' × '+image.naturalHeight+'  ·  '+art.ext.toUpperCase();
   $('haze').style.setProperty('--pic','url('+path+')');
 };
 image.onerror=()=>{if(image.hasAttribute('src'))notify('Не получилось открыть фон этой карты.',true)};
 image.src=path;
}
function cycle(dir){artIndex.set(current.id,((artIndex.get(current.id)||0)+dir+current.pics.length)%current.pics.length);rememberArt();showArt();render(true)}
on('prevImage',()=>cycle(-1));on('nextImage',()=>cycle(1));
on('image',()=>{$('full').src=image.src;$('viewer').showModal()});
on('expand',()=>image.click());on('full',()=>$('viewer').close());
on('fullSave',()=>{$('viewer').close();save('bg')});
function bar(id){const e=$(id);e.style.setProperty('--pct',(e.value-e.min)/(e.max-e.min)*100+'%')}
function playing(state){
 document.body.classList.toggle('playing',state);post('state',{playing:state});
 $('play').innerHTML=ico(state?'pause':'play');$('play').title=state?'Пауза (Пробел)':'Слушать (Пробел)'
}
player.onloadedmetadata=()=>{
 if(!current||!Number.isFinite(player.duration)||!player.duration)return;
 current.duration=player.duration;resumeTrack();
 $('end').textContent=clock(player.duration);$('seek').disabled=false;
 const row=visible.get(shown.indexOf(current));
 if(row){row.querySelector('time').textContent=clock(player.duration);row.querySelector('time').title='Длительность трека'}
};
player.onplay=()=>{playing(true);updateMedia(true)};player.onpause=()=>{playing(false);updateMedia(false)};
player.onended=()=>ended();
player.ontimeupdate=()=>{
 if(!ready||!Number.isFinite(player.duration))return;
 $('now').textContent=clock(player.currentTime);$('seek').value=1000*player.currentTime/player.duration;bar('seek')
};
player.onerror=()=>{if(player.hasAttribute('src')){wantPlay=false;playing(false);notify('Не удалось воспроизвести запись. Можно попробовать скачать MP3.',true)}};
function playNow(){
 if(!current?.hasAudio)return;
 wantPlay=true;startAudio();
 if(ready)player.play().catch(e=>{if(e.name!=='AbortError'){wantPlay=false;notify('Не удалось включить трек.',true)}})
}
function toggle(){if(!player.paused||wantPlay&&!ready){player.pause();wantPlay=false}else playNow()}
on('prev',()=>move(-1));on('next',()=>move(1));on('play',toggle);
$('seek').oninput=()=>{bar('seek');if(player.duration)player.currentTime=player.duration*$('seek').value/1000};
$('volume').value=store.vol??35;
function volume(){
 const v=+$('volume').value;
 player.volume=v/100;store.vol=v;if(v>0)store.unmute=v;bar('volume');$('mute').innerHTML=ico(v?'volume':'quiet')
}
$('volume').oninput=volume;
on('mute',()=>{$('volume').value=player.volume?0:store.unmute||35;volume()});volume();
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')hideMenus();
 if(document.querySelector('dialog[open]')){
  if($('effects').open&&e.code==='Space'){e.preventDefault();if(!e.repeat)toggle()}
  return
 }
 if(e.key==='F5'){e.preventDefault();if(!loading&&!saving)post('load');return}
 if(loading)return;
 if(e.ctrlKey&&e.code==='KeyM'){e.preventDefault();post('mini');return}
 if(e.ctrlKey&&e.code==='KeyK'){e.preventDefault();setStage(false);$('query').focus();$('query').select();return}
 if(e.target===$('query')){
  if(e.key==='Escape')$('clear').click();
  if(e.key==='Enter'&&shown.length){pick(shown[0],true);$('query').blur()}
  return
 }
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)toggle()}
 if(e.code==='KeyM'&&!e.ctrlKey&&!e.altKey&&!e.repeat)$('mute').click();
 if(['Equal','Minus','NumpadAdd','NumpadSubtract'].includes(e.code)){
  e.preventDefault();$('volume').value=+$('volume').value+(['Equal','NumpadAdd'].includes(e.code)?5:-5);volume()
 }
 if(e.code==='BracketLeft')markLoop(player.currentTime,'a');
 if(e.code==='BracketRight')markLoop(player.currentTime,'b');
 if(e.key==='Escape'){if(loopA==null&&document.body.classList.contains('stage'))setStage(false);resetLoop()}
 if(e.target.type==='range'&&e.target.matches(':focus-visible'))return;
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();move(e.key==='ArrowDown'?1:-1)}
 if(['ArrowLeft','ArrowRight'].includes(e.key)&&ready&&player.duration)player.currentTime=Math.max(0,player.currentTime+(e.key==='ArrowRight'?5:-5));
});
function busy(state){
 saving=state;
 for(const id of ['refresh','changeFolder','changeSource','auto'])$(id).disabled=state;
 $('mp3').disabled=state||!current?.hasAudio;$('saveBg').disabled=state||!current?.pics.length;$('banner').disabled=state||image.hidden;
 $('downloadMany').disabled=state||!selected.size;
 if(!state)$('task').hidden=true;
}
function save(mode,items=[current],data=null){
 if(loading||saving||!items.length)return;
 $('downloads').close();$('toast').hidden=true;busy(true);
 post('save',{mode,cover,version,items:items.map(t=>[t.id,artIndex.get(t.id)||0]),data})
}
on('mp3',()=>save('mp3'));on('saveBg',()=>save('bg'));
$$('[data-mode]').forEach(n=>n.onclick=()=>save(n.dataset.mode,[...selected]));
function failed(msg){
 loading=false;$('status').classList.remove('connected');$('loader').hidden=false;
 $('loadTitle').textContent='Медиатека недоступна';$('loadText').textContent=msg;
 $('recover').hidden=false;
 $('progress').parentElement.hidden=true
}
const connected=window.__TAURI__.event.listen('reply',async e=>{
 const m=e.payload;
 switch(m.type){
  case 'toggle':if(!loading)toggle();break;
  case 'previous':if(!loading)move(-1,true);break;
  case 'next':if(!loading)move(1,true);break;
  case 'compact':document.body.classList.toggle('compact',m.compact);$('mini').title=m.compact?'Развернуть (Ctrl M)':'Мини-плеер поверх окон (Ctrl M)';break;
  case 'config':
   setText('output',m.folder);setText('source',m.root);$('open').title=m.folder;
   $('status').title=m.root+' · Сменить папку';$('auto').hidden=true;if(m.kind)$('sourceKind').textContent=m.kind;break;
  case 'choices':sourceChoices(m);break;
  case 'loading':
   if(current&&!loading)saveSession();
   loading=true;hideMenus();$('prefs').close();$('connect').close();$('toast').hidden=true;
   $('loadTitle').textContent='Собираю медиатеку';$('loadText').textContent='Ищу треки и коллекции…';
   $('progress').style.width='6%';$('progress').parentElement.hidden=false;
   $('recover').hidden=true;$('loader').hidden=false;break;
  case 'progress':
   $('progress').style.width=100*m.current/m.total+'%';$('loadText').textContent=fmt(m.current)+' из '+fmt(m.total)+' папок и наборов';break;
  case 'loaded':
   try {
    version=m.version;
    const db=await (await fetch('http://beats.localhost/library')).json();
    if(!db.tracks.length){failed('В этой папке пока нет карт со звуком или фонами.');return}
    const keep=root===db.root?current?.key:null;
    if(current)savePosition();
    if(!keep){$('query').value='';$('clear').hidden=true}
    gameKind=db.kind;root=db.root;rows=db.tracks;selected.clear();artIndex.clear();multi=false;initLibrary(db);
    for(const t of rows)t.search=norm([t.title,t.artist,t.mapper,t.setId>0?t.setId:'',t.alt].join(' '));
    $('sourceInfo').textContent=fmt(db.sets)+' наборов карт · '+fmt(rows.filter(t=>t.hasAudio).length)+' аудиозаписей · '+fmt(sets.length)+' коллекций';
    $('status').classList.add('connected');
    $('loader').hidden=true;loading=false;document.body.classList.remove('boot');sortRows();restorePlayer(keep);setStage(Boolean(keep&&document.body.classList.contains('stage')));
    window.dispatchEvent(new Event('aoi-ready'));
    if(m.note)notify(m.note,true);
    else if(version>1||justSelected)notify('Загружено · '+fmt(rows.filter(t=>t.hasAudio).length)+' '+countName(rows.filter(t=>t.hasAudio).length,['трек','трека','треков'])+' · '+fmt(sets.length)+' '+countName(sets.length,['коллекция','коллекции','коллекций']));
    justSelected=false;
   }catch(err){failed('Не удалось открыть список. '+err.message)}
   break;
  case 'updated':await applyChanges(m.version);break;
  case 'loadError':failed(m.error);break;
  case 'saving':
   $('task').hidden=false;$('job').textContent=(m.total>1?m.done+' / '+m.total+' · ':'Сохранение · ')+m.title;
   $('jobProgress').style.width=(m.total===1?52:100*m.done/m.total)+'%';break;
  case 'saved':
   busy(false);
   if(m.errors)notify('Сохранено '+m.done+', ошибок '+m.errors+'. '+m.firstError,true,m.done>0);
   else if(m.cancelled)notify('Отменено. Сохранено файлов — '+m.done,false,m.done>0);
   else notify(m.done===1?'Сохранено · '+m.file:'Сохранено файлов — '+m.done,false,true);
   break;
  case 'notice':notify(m.text);break;
  case 'error':busy(false);notify(m.error,true);break;
 }
});
const canvas=$('crop'),ctx=canvas.getContext('2d',{alpha:false});
let cx=.5,cy=.5,drag=null;
function redraw(){
 const w=canvas.width,h=canvas.height,iw=image.naturalWidth,ih=image.naturalHeight;
 const k=Math.max(w/iw,h/ih)*$('zoom').value/100,sw=w/k,sh=h/k;
 const x=Math.min(iw-sw,Math.max(0,iw*cx-sw/2)),y=Math.min(ih-sh,Math.max(0,ih*cy-sh/2));
 cx=(x+sw/2)/iw;cy=(y+sh/2)/ih;
 ctx.fillStyle='#111116';ctx.fillRect(0,0,w,h);ctx.imageSmoothingQuality='high';
 ctx.drawImage(image,x,y,sw,sh,0,0,w,h);
 $('sizeLabel').textContent=w+' × '+h+'  ·  JPG';$('zoomLevel').textContent=$('zoom').value+'%';bar('zoom');
}
function reset(){cx=cy=.5;$('zoom').value=100;redraw()}
function resize(w,h){
 const ok=[w,h].every(n=>Number.isInteger(n)&&n>=64&&n<=4096);
 $('saveBanner').disabled=!ok;
 if(!ok){$('sizeLabel').textContent='Укажи от 64 до 4096 пикселей';return}
 canvas.width=w;canvas.height=h;
 canvas.style.width='min(100%, '+43*w/h+'vh)';
 canvas.style.height='auto';reset()
}
on('banner',()=>{$('downloads').close();$('editor').showModal();$('sizes').querySelector('.chosen').click()});
on('reset',reset);$('zoom').oninput=redraw;
$$('[data-size]').forEach(b=>b.onclick=()=>{
 $$('[data-size]').forEach(n=>n.classList.toggle('chosen',n===b));
 const [w,h]=b.dataset.size.split(',').map(Number);$('custom').hidden=!!w;
 resize(w||+$('cw').value,h||+$('ch').value)
});
$('cw').oninput=$('ch').oninput=()=>resize(+$('cw').value,+$('ch').value);
canvas.onpointerdown=e=>{
 const k=Math.max(canvas.width/image.naturalWidth,canvas.height/image.naturalHeight)*$('zoom').value/100;
 drag={x:e.clientX,y:e.clientY,cx,cy,dx:canvas.width/canvas.clientWidth/k/image.naturalWidth,dy:canvas.height/canvas.clientHeight/k/image.naturalHeight};
 canvas.setPointerCapture(e.pointerId)
};
canvas.onpointermove=e=>{if(drag){cx=drag.cx-(e.clientX-drag.x)*drag.dx;cy=drag.cy-(e.clientY-drag.y)*drag.dy;redraw()}};
canvas.onlostpointercapture=()=>drag=null;
canvas.onwheel=e=>{e.preventDefault();$('zoom').value=+$('zoom').value-Math.sign(e.deltaY)*8;redraw()};
on('saveBanner',()=>{const data=canvas.toDataURL('image/jpeg',.955).split(',')[1];$('editor').close();save('banner',[current],data)});

'use strict';
const $=id=>document.getElementById(id), $$=sel=>[...document.querySelectorAll(sel)];
const paths={
 verses:'M4 5h16M4 10h10M4 15h6M20 11v6.2a2.8 2.8 0 1 1-2.8-2.8H20M20 11l-4 1',
 grip:'M8 5h.2M16 5h.2M8 12h.2M16 12h.2M8 19h.2M16 19h.2',
 undo:'M9 5l-6 6 6 6M3 11h11a6 6 0 016 6v2',
 external:'M14 4h6v6M20 4L9 15M10 5H5a1 1 0 00-1 1v13a1 1 0 001 1h13a1 1 0 001-1v-5',
 focus:'M4 10V5a1 1 0 0 1 1-1h5M14 4h5a1 1 0 0 1 1 1v5M20 14v5a1 1 0 0 1-1 1h-5M10 20H5a1 1 0 0 1-1-1v-5',
 share:'M12 15V3m-4 4 4-4 4 4M6 10H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1',
 user:'M20 21v-2a6 6 0 00-6-6h-4a6 6 0 00-6 6v2 M16 7a4 4 0 11-8 0 4 4 0 118 0',
 stack:'M3 7l9-4 9 4-9 4-9-4z M3 12l9 4 9-4M3 17l9 4 9-4',

 mini:'M5 4h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2z M12 11h6v6h-6z',
 palette:'M12 3a9 9 0 000 18c1.7 0 2.7-1.6 1.8-3.1-1.2-2 .2-3.5 2-3.5H18c5.8 0 4.1-11.4-6-11.4z M7 12h.2M10 8h.2M15 8h.2M17 11h.2',
 collection:'M3 5a2 2 0 012-2h4v7H3z M15 3h4a2 2 0 012 2v5h-6z M3 14h6v7H5a2 2 0 01-2-2z M15 14h6v5a2 2 0 01-2 2h-4z',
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
const post=(type,data={})=>window.__TAURI__.core.invoke('message',{msg:{type,language,...data}}).catch(e=>notify(String(e),true));
const on=(id,fn)=>$(id).onclick=fn;
const perUser=new Set(['favs','books','theme','shape','syncState','recent','art','pos','framing','moments']);
const storageKey=k=>perUser.has(k)&&localStorage.aoiActive?'user.'+localStorage.aoiActive+'.'+k:k;
const store=new Proxy({},{
 get:(_,k)=>localStorage[storageKey(k)],
 set:(_,k,v)=>{localStorage.setItem(storageKey(k),String(v));if(['favs','books','theme','shape','moments'].includes(k))window.aoiChanged?.();return true}
}), scrollEl=$('scroll');
const decks=[$('audio'),new Audio()];
decks[1].crossOrigin='anonymous';decks[1].preload='metadata';
let player=decks[0];
const sourceUrl=(deck,t)=>'http://beats.localhost/audio/'+version+'/'+t.id+(deck===decks[1]?'/1':'');
function onMedia(name,handler){
 for(const deck of decks)deck.addEventListener(name,event=>{if(deck===player)handler(event)})
}
let image=$('image'),artRevision=0,artFadeUntil=0;
const fmt=n=>n.toLocaleString(uiLocale()), clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const el=(tag,c,txt)=>{const a=document.createElement(tag);a.className=c;if(txt!=null)a.textContent=txt;return a};
const setText=(id,text)=>{$(id).textContent=text;$(id).title=text};
const norm=s=>s.normalize('NFKD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/ё/g,'е');
let rows=[],shown=[],current,version=0,root='',onlyFav=false,multi=false,selected=new Set(),artIndex=new Map(),saving=false,loading=true;
let fav=new Set(JSON.parse(store.favs||'[]')),sort=store.sort||'played',cover=store.cover||'square';
let toastTimer,searchCursor=-1;
function notify(msg,error=false,show=false){
 $('undoLibrary').hidden=true;$('undoLibrary').onclick=null;
 const toast=$('toast'),parent=$('resonance').open?$('resonance'):document.querySelector('dialog[open]')||document.body;
 parent.append(toast);$('feedback').textContent=localError(msg);$('reveal').hidden=!show;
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
 downloadButtons();
 $$('[data-sort]').forEach(b=>{b.classList.toggle('chosen',sort===b.dataset.sort);if(sort===b.dataset.sort)$('sortText').textContent=b.textContent});
}
$$('[data-cover]').forEach(b=>b.onclick=()=>{cover=store.cover=b.dataset.cover;prefs()});
const collators={};
function compare(a,b){return (collators[language]??=new Intl.Collator(language,{numeric:true,sensitivity:'base'})).compare(a,b)}
function sortRows(keepScroll=false){
 const comp=sort==='artist'||sort==='title'?(a,b)=>compare(a[sort],b[sort]):(a,b)=>b[sort]-a[sort]||b.added-a.added;
 rows.sort(comp);prefs();filter(keepScroll);
}
$$('[data-sort]').forEach(b=>b.onclick=()=>{sort=store.sort=b.dataset.sort;sortRows()});
function filter(keepScroll=false) {
 const query=$('query').value.trim(),pool=scopeRows();
 shown=librarySearch.run(onlyFav?pool.filter(t=>fav.has(t.key)):pool,query);
 searchCursor=query&&shown.length?0:-1;
 $('query').setAttribute('aria-expanded',String(!!shown.length));
 $('searchAll').hidden=!!shown.length||!query||!(scope||onlyFav);
 $('total').textContent=fmt(shown.length);
 $('empty').hidden=!!shown.length;scrollEl.hidden=!shown.length;
 const noFav=onlyFav&&!query;
 $('empty').querySelector('strong').textContent=noFav?tr('Здесь будет избранное'):tr('Ничего не нашлось');
 $('empty').querySelector('p').textContent=noFav?tr('Нажми на сердечко рядом с треком, чтобы добавить его сюда.'):tr('Попробуй другое название или ID карты.');
 if(!keepScroll)scrollEl.scrollTop=0;
 window.aoiCatalog?.();render(true);selection();paintCursor();
}
on('searchAll',()=>{$('all').click();$('query').focus()});
on('clear',()=>{$('query').value='';$('query').oninput();$('query').focus()});
$('query').oninput=e=>{$('clear').hidden=!$('query').value;window.catalogInput?.(!e?.isComposing);filter()};
for(const id of ['all','faves'])on(id,()=>{
 scope=null;libraryTitle();onlyFav=id==='faves';$('faves').classList.toggle('on',onlyFav);$('all').classList.toggle('on',!onlyFav);filter()
});
function like(t) {
 if(!fav.has(t.key)&&current===t)motion($('like'),[{transform:'scale(1)'},{transform:'scale(1.28) rotate(-8deg)',offset:.42},{transform:'scale(.96)',offset:.74},{transform:'scale(1)'}],380);
 if(fav.has(t.key))fav.delete(t.key);else fav.add(t.key);
 store.favs=JSON.stringify([...fav]);paintHeart();
 if(onlyFav)filter(true);else for(const [i,row] of visible){
  if(shown[i]!==t)continue;
  const b=row.querySelector('.heart');const added=fav.has(t.key);
  b.classList.toggle('liked',added);b.title=added?tr('Убрать из избранного'):tr('В избранное');
  if(added)motion(b,[{scale:1},{scale:1.28,offset:.36},{scale:.92,offset:.76},{scale:1}],330)
 }
}
function paintHeart(){
 const on=fav.has(current?.key);$('like').classList.toggle('liked',on);$('like').title=on?tr('Убрать из избранного'):tr('В избранное');
}
on('like',()=>like(current));
function selection(){
 $('batch').hidden=!multi;$('listMany').disabled=!selected.size;
 $('select').classList.toggle('active',multi);
 $('select').innerHTML=ico(multi?'close':'select')+(multi?tr('Отмена'):tr('Выбрать'));
 $('batchCount').textContent=tr('Выбрано ')+fmt(selected.size);
 $('downloadMany').disabled=selected.size===0||saving;
 $('checkAll').innerHTML=ico('select')+(shown.length&&shown.every(t=>selected.has(t))?tr('Снять все'):tr('Все'));
}
function chooseMode(value){multi=value;selected.clear();selection();render(true)}
on('select',()=>chooseMode(!multi));
on('checkAll',()=>{let all=shown.every(t=>selected.has(t));shown.forEach(t=>all?selected.delete(t):selected.add(t));selection();render(true)});
const trackOverlay=ico('play')+ico('pause')+'<span class="equal"><i></i><i></i><i></i><i></i></span>';
// Skip offscreen or discarded nodes before native image decoding begins.
const pendingThumbs=new Set();
let thumbsRunning=0,thumbFrame=0,thumbIdle=0,lastScroll=-Infinity,lastTop=0;
function pumpThumbnails(){
 thumbFrame=0;
 if(thumbIdle)return;
 for(const img of pendingThumbs){
  if(thumbsRunning>=2)break;
  pendingThumbs.delete(img);
  if(!img.isConnected||!img.getClientRects().length)continue;
  observer.unobserve(img);
  thumbsRunning++;
  const done=()=>{img.onload=img.onerror=null;thumbsRunning--;scheduleThumbs()};
  img.onload=done;img.onerror=()=>{done();img.remove()};
  img.src=img.dataset.src
 }
}
function scheduleThumbs(){if(!thumbIdle&&!thumbFrame&&pendingThumbs.size)thumbFrame=requestAnimationFrame(pumpThumbnails)}
const observer=new IntersectionObserver(entries=>{
 for(const entry of entries){
  if(entry.isIntersecting&&entry.target.isConnected&&!entry.target.hasAttribute('src'))pendingThumbs.add(entry.target);else pendingThumbs.delete(entry.target)
 }
 scheduleThumbs()
},{rootMargin:'90px'});
function thumbnail(t,index=0){
 const img=new Image();img.draggable=false;img.alt='';img.decoding='async';
 img.dataset.src='http://beats.localhost/thumb/'+version+'/'+t.id+'/'+index;
 observer.observe(img);
 return img
}
// One row owns one set of event handlers. Rebinding changes only the track and its data.
const freeRows=[],visible=new Map();
let rh=76,renderedFrom=-1,renderedTo=-1;
function releaseThumb(img){
 if(!img)return;
 observer.unobserve(img);pendingThumbs.delete(img);img.remove()
}
function trackRow(){
 const row=el('div','track');
 row.setAttribute('role','option');
 const check=el('button','check');check.innerHTML=ico('check');
 const thumb=el('div','thumb');thumb.innerHTML=ico('disc');
 const overlay=el('button','overlay');overlay.innerHTML=trackOverlay;
 thumb.append(overlay);
 const detail=el('div','grow'),title=el('strong','el'),artist=el('small','el');
 const artistText=document.createTextNode(''),variant=el('span','sub');
 artist.append(artistText,variant);detail.append(title,artist);
 const time=el('time',''),heart=el('button','icon heart'),more=el('button','icon more');
 heart.innerHTML=ico('heart');more.innerHTML=ico('dots');
 row.append(check,thumb,detail,time,heart,more);
 row.ui={check,thumb,overlay,title,artistText,variant,time,heart,more};
 overlay.onclick=e=>{
  e.stopPropagation();
  if(row.song===current)toggle();else pick(row.song,true)
 };
 heart.onclick=e=>{e.stopPropagation();like(row.song)};
 more.onclick=e=>{e.stopPropagation();songMenu(row.song,e)};
 row.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();songMenu(row.song,e)};
 row.onclick=()=>{
  const t=row.song;
  if(multi){
   if(selected.has(t))selected.delete(t);else selected.add(t);
   check.classList.toggle('checked',selected.has(t));selection()
  }else if(t!==current)pick(t,true);else toggle()
 };
 row.ondblclick=()=>{if(!multi&&row.song===current&&row.song.hasAudio&&player.paused&&!wantPlay)playNow()};
 return row
}
function bindTrack(row,t,i){
 const ui=row.ui,active=t===current,liked=fav.has(t.key);
 const index=artIndex.get(t.id)||0;
 if(row.song!==t||ui.version!==version||ui.index!==index){
  releaseThumb(ui.img);ui.img=null;
  ui.index=index;ui.version=version;
 }
 if(row.song!==t){
  row.song=t;
  row.title=t.artist+' — '+t.title+' · '+t.mapper+(t.variant?' · '+t.variant:'')+(t.setId>0?' · #'+t.setId:'');
  ui.title.textContent=t.title;ui.artistText.data=t.artist;
  ui.variant.textContent=t.variant?'  ·  '+t.variant:'';
  ui.overlay.hidden=!t.hasAudio
 }
 if(!thumbIdle)attachThumb(row);
 row.id='result-'+i;row.classList.toggle('pointed',i===searchCursor);
 bindHandle(row,t,i);
 row.style.top=i*rh+'px';row.classList.toggle('current',active);
 row.setAttribute('aria-selected',active);row.setAttribute('aria-posinset',i+1);row.setAttribute('aria-setsize',shown.length);
 ui.check.hidden=!multi;ui.check.classList.toggle('checked',selected.has(t));
 ui.check.title=tr('Выбрать');ui.overlay.title=tr('Слушать / пауза');
 ui.time.textContent=!t.hasAudio?tr('Фон'):t.duration?clock(t.duration):t.seconds?'≈ '+clock(t.seconds):'—';
 ui.time.title=t.duration?tr('Длительность трека'):tr('Примерная длина карты');
 ui.heart.classList.toggle('liked',liked);ui.heart.title=liked?tr('Убрать из избранного'):tr('В избранное');
 ui.more.title=tr('Меню трека')
}
function discardRow(row){
 releaseThumb(row.ui.img);row.ui.img=null;row.song=null;
 row.remove();if(freeRows.length<40)freeRows.push(row)
}
function attachThumb(row){
 const t=row.song,ui=row.ui;
 if(!t||ui.img||(!t.pics.length&&!t.scanArt))return;
 ui.img=thumbnail(t,ui.index);ui.thumb.insertBefore(ui.img,ui.overlay)
}
function render(reset=false){
 const list=$('list'),viewport=scrollEl.clientHeight;
 // ResizeObserver rebinds this small window of rows when the library becomes visible.
 if(!viewport&&focusMode){if(reset)renderedFrom=-1;return}
 const height=reset?parseInt(getComputedStyle(document.documentElement).getPropertyValue('--rh')):rh;
 if(reset){rh=height;list.style.height=(shown.length*rh)+'px'}
 const y=scrollEl.scrollTop;
 const start=viewport?Math.max(0,Math.floor(y/rh)-2):0;
 const end=viewport?Math.min(shown.length,Math.ceil((y+viewport)/rh)+2):0;
 if(!reset&&renderedFrom===start&&renderedTo===end)return;
 if(renderedFrom===-1)reset=true;
 renderedFrom=start;renderedTo=end;
 for(const [i,row] of visible)if(i<start||i>=end){discardRow(row);visible.delete(i)}
 const batch=document.createDocumentFragment();
 for(let i=start;i<end;i++){
  const live=visible.get(i);
  if(live){if(reset)bindTrack(live,shown[i],i);continue}
  const row=freeRows.pop()||trackRow();
  bindTrack(row,shown[i],i);visible.set(i,row);batch.append(row)
 }
 if(batch.childElementCount)list.append(batch);
 if(typeof scheduleTimes==='function')scheduleTimes();
 if(searchCursor>=0){
  if(visible.has(searchCursor))$('query').setAttribute('aria-activedescendant','result-'+searchCursor);
  else $('query').removeAttribute('aria-activedescendant')
 }
}
scrollEl.onscroll=()=>{
 const now=performance.now(),y=scrollEl.scrollTop,elapsed=now-lastScroll;
 // Keep artwork loading during a slow wheel scroll, but skip transient rows in a fling.
 const rapid=elapsed<85&&Math.abs(y-lastTop)>rh*Math.max(.4,elapsed/36);
 if(rapid||thumbIdle){
  if(!thumbIdle)scrollEl.classList.add('flinging');
  clearTimeout(thumbIdle);
  thumbIdle=setTimeout(()=>{
   thumbIdle=0;scrollEl.classList.remove('flinging');
   visible.forEach(attachThumb);scheduleThumbs()
  },rapid?85:35)
 }
 lastTop=y;lastScroll=now;render()
};
new ResizeObserver(()=>render(true)).observe(scrollEl);
let coverTimer=0,token=0,wantPlay=false,ready=false,loadTimer=0,lastPick=-Infinity,artRequest=null,pendingImage=null;
function cancelArt(){
 artRevision++;clearTimeout(artworkTimer);
 artRequest?.abort();artRequest=null;
 if(pendingImage){
  URL.revokeObjectURL(pendingImage.src);
  pendingImage.removeAttribute('src');pendingImage=null
 }
}
function stop(handoff){
 window.dispatchEvent(new Event('aoi-depart'));
 token++;clearTimeout(coverTimer);clearTimeout(loadTimer);cancelArt();clearTimeout(waveTimer);waveRequest?.abort();
 wantPlay=false;ready=false;
 if(handoff){transitions.adopt(handoff);return}
 transitions.stop();
 if(player.hasAttribute('src')){player.pause();player.removeAttribute('src');player.load()}
 if(document.body.classList.contains('playing'))playing(false)
}
function paintActive(){
 for(const [i,row] of visible){
  const active=shown[i]===current;
  if(row.classList.contains('current')===active)continue;
  row.classList.toggle('current',active);row.setAttribute('aria-selected',active);
 }
}
function pick(t,autoplay=false,why='direct',handoff=null){
 if(why==='direct'&&window.aoiParty?.blocked())return;
 if(t)prepareQueue(t,why);
 const now=performance.now(),rapid=!handoff&&now-lastPick<360;
 lastPick=now;
 artFadeUntil=handoff?now+Math.min(3000,handoff.length*1000):0;
 stop(handoff);current=t;resetLoop();
 $('panel').hidden=!t;$('waiting').hidden=!!t;
 if(!t)return;
 const n=token;
 if(!rapid)motion($('description'),[{opacity:.4,translate:'0 4px'},{opacity:1,translate:'0 0'}],275);
 setText('title',t.title);setText('artist',t.artist);trackLinks(t);
 $('title').classList.toggle('long',t.title.length>22);paintPlayStatus();
 $('format').textContent=t.hasAudio?t.format:tr('Только фон');
 $('bpm').textContent=t.bpm>0?t.bpm+' BPM':'';$('bpm').hidden=t.bpm<=0;
 setText('mapper',tr('Карта от ')+t.mapper+(t.variant?'  ·  '+t.variant:'')+(t.setId>0?'  ·  #'+t.setId:''));
 $('now').textContent='0:00';$('end').textContent=t.duration?clock(t.duration):'–:––';
 $('seek').value=0;$('seek').disabled=true;bar('seek');
 $('play').disabled=!t.hasAudio;
 $('expand').hidden=$('dimensions').hidden=$('variants').hidden=true;
 paintHeart();paintActive();
 wantPlay=autoplay&&t.hasAudio;
 // Selection stays immediate. Don't start a media pipeline for every key repeat.
 const commit=()=>{
  if(n!==token||t!==current)return;
  selectSound(t);selectedTrack(t,why);window.dispatchEvent(new Event('aoi-track'));
  if(rapid&&why!=='resume')coverTimer=setTimeout(()=>{if(n===token)showArt()},170);else showArt();
  if(!t.hasAudio)return;
  if(handoff){
   ready=true;audioSettings();loadedTrack();playing(true);updateMedia(true);requestWave();
   window.dispatchEvent(new Event('aoi-handoff'));return
  }
  player.preload='metadata';player.src=sourceUrl(player,t);
  ready=true;syncRate();if(wantPlay)playNow()
 };
 if(!rapid||why==='resume')commit();else loadTimer=setTimeout(commit,145)
}
async function showArt(){
 clearTimeout(coverTimer);cancelArt();const rev=artRevision;
 const t=current,p=artIndex.get(t.id)||0,art=t.pics[p];
 $('variants').hidden=t.pics.length<2;
 $('number').textContent=(p+1)+' / '+t.pics.length;
 $('variants').title=art?.label||'';
 $('expand').hidden=$('dimensions').hidden=true;
 const emptyArt=()=>{
  URL.revokeObjectURL(image.src);image.hidden=true;image.removeAttribute('src');
  ambientArt(null);window.dispatchEvent(new Event('aoi-art'))
 };
 if(t.scanArt){
  const v=version;artRequest=new AbortController();
  fetch('http://beats.localhost/art/'+v+'/'+t.id,{signal:artRequest.signal}).then(r=>r.ok?r.json():null).then(pics=>{
   if(!Array.isArray(pics))throw Error('Missing artwork index');
   if(v!==version)return;t.pics=pics;t.scanArt=false;
   if(pics.length<=p)artIndex.set(t.id,0);
   if(current===t&&artRevision===rev){showArt();prefs()}
  }).catch(()=>{if(artRevision===rev)emptyArt()});
  return
 }
 if(!art){emptyArt();return}
 const path='http://beats.localhost/image/'+version+'/'+t.id+'/'+p;
 // Read once. Both the full-resolution image and its small palette preview use this blob.
 artRequest=new AbortController();
 const incoming=new Image();
 incoming.decoding='async';incoming.alt=tr('Фон карты');incoming.draggable=false;
 let blob;
 try{
  const response=await fetch(path,{signal:artRequest.signal});
  if(!response.ok)throw Error('Missing cover');
  blob=await response.blob();
  if(rev!==artRevision)return;
  pendingImage=incoming;
  incoming.src=URL.createObjectURL(blob);
  await incoming.decode()
 }catch{
  if(rev!==artRevision)return;
  URL.revokeObjectURL(incoming.src);pendingImage=null;emptyArt();
  notify(tr('Не получилось открыть фон этой карты.'),true);return
 }
 if(rev!==artRevision)return;
 pendingImage=null;artRequest=null;
 const old=image;
 URL.revokeObjectURL(old.src);
 old.removeAttribute('id');old.className='leaving';old.setAttribute('aria-hidden','true');
 image=incoming;image.id='image';old.after(image);
 $('expand').hidden=$('dimensions').hidden=false;
 frameArt(t,p,art.ext);
 revealArt(old,image);artReady(blob,rev);window.dispatchEvent(new Event('aoi-art'))
}
function cycle(dir){artIndex.set(current.id,((artIndex.get(current.id)||0)+dir+current.pics.length)%current.pics.length);rememberArt();showArt();render(true)}
on('prevImage',()=>cycle(-1));on('nextImage',()=>cycle(1));
$('artBox').addEventListener('click',e=>{if(e.target===image&&!$('expand').hidden){$('full').src=image.src;$('viewer').showModal()}});
on('expand',()=>image.click());on('full',()=>$('viewer').close());
$('viewer').addEventListener('close',()=>$('full').removeAttribute('src'));
on('fullSave',()=>{$('viewer').close();save('bg')});
function bar(id){const e=$(id);e.style.setProperty('--pct',(e.value-e.min)/(e.max-e.min)*100+'%')}
function paintPlayStatus(){
 $('playStatus').textContent=tr(!current?.hasAudio?'Только фон':document.body.classList.contains('playing')?'Сейчас играет':'На паузе')
}
function playing(state){
 document.body.classList.toggle('playing',state);paintPlayStatus();post('state',{playing:state});
 $('play').innerHTML=ico(state?'pause':'play');$('play').title=state?tr('Пауза (Пробел)'):tr('Слушать (Пробел)')
}
function loadedTrack(){
 if(!ready||!current||!Number.isFinite(player.duration)||!player.duration)return;
 current.duration=player.duration;resumeTrack();
 $('end').textContent=clock(player.duration);$('seek').disabled=false;
 paintDuration(current)
};
onMedia('loadedmetadata',loadedTrack);
onMedia('play',()=>{if(!player.paused){playing(true);updateMedia(true)}});
onMedia('pause',()=>{if(player.paused){playing(false);updateMedia(false)}});
onMedia('ended',()=>{if(ready&&player.ended)ended()});
onMedia('timeupdate',()=>{
 if(!ready||!Number.isFinite(player.duration))return;
 $('now').textContent=clock(player.currentTime);$('seek').value=1000*player.currentTime/player.duration;bar('seek')
});
onMedia('error',()=>{if(ready&&player.error&&player.hasAttribute('src')){wantPlay=false;playing(false);notify(tr('Не удалось воспроизвести запись. Можно попробовать скачать MP3.'),true)}});
function playNow(){
 if(!current?.hasAudio)return;
 wantPlay=true;startAudio();
 const n=token;
 if(ready)player.play().catch(e=>{if(n===token&&e.name!=='AbortError'){wantPlay=false;notify(tr('Не удалось включить трек.'),true)}})
}
function toggle(){if(window.aoiParty?.blocked())return;if(!player.paused||wantPlay&&(!ready||player.readyState<2)){player.pause();wantPlay=false;parkAudio()}else playNow()}
on('prev',()=>move(-1));on('next',()=>move(1));on('play',toggle);
$('seek').oninput=()=>{bar('seek');if(player.duration)player.currentTime=player.duration*$('seek').value/1000};
$('volume').value=store.vol??35;
function volume(){
 const v=+$('volume').value;
 $('volumeValue').value=v+'%';$('volume').setAttribute('aria-valuetext',v+'%');
 for(const deck of decks)deck.volume=v/100;store.vol=v;if(v>0)store.unmute=v;bar('volume');$('mute').innerHTML=ico(v?'volume':'quiet')
}
$('volume').oninput=volume;
on('mute',()=>{$('volume').value=player.volume?0:store.unmute||35;volume()});volume();
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented)return;
 if(e.key==='Escape')hideMenus();
 if(document.querySelector('dialog[open]')){
  if(($('effects').open||$('downloads').open||$('editor').open||$('lineup').open)&&e.code==='Space'&&!e.target.matches('input,textarea,select,button')){e.preventDefault();if(!e.repeat)toggle()}
  return
 }
 if(e.key==='F5'){e.preventDefault();if(!loading&&!saving)post('load');return}
 if(loading)return;
 if(e.ctrlKey&&e.code==='KeyM'){e.preventDefault();post('mini');return}
 if(e.ctrlKey&&e.code==='KeyL'){e.preventDefault();locateCurrent();return}
 if(e.ctrlKey&&e.code==='KeyK'){e.preventDefault();setStage(false);$('query').focus();$('query').select();return}
 if(e.target===$('query')){searchKey(e);return}
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)toggle()}
 if(e.code==='KeyM'&&!e.ctrlKey&&!e.altKey&&!e.repeat)e.shiftKey?$('mute').click():window.aoiMoments.add();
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
// A download owns its target even when playback advances via timer, tray or media keys.
let download=null,exportId=0;
function downloadButtons(){
 if(!download)return;
 const t=download.track;
 const noArt=!t.pics[download.pic];
 $('mp3').disabled=saving||!t.hasAudio||(download.withFx&&!download.mix);
 $('saveBg').disabled=saving||noArt;
 $('banner').disabled=saving||noArt||download.opening;
 $('coverMenu').disabled=saving;
 $('mp3').title=cover==='none'||noArt?tr('Без обложки'):cover==='full'?tr('С обложкой из целого фона'):tr('С квадратной обложкой из фона')
}
function releaseDownload(){
 if(!download)return;
 download.abort.abort();
 if(download.image){download.image.removeAttribute('src');download.image=null}
 discardItem($('exportTrack').firstChild);download=null
}
function openDownloads(t){
 if(!t||loading||saving)return;
 releaseDownload();
 const target=download={track:t,version,pic:artIndex.get(t.id)||0,abort:new AbortController()};
 prepareMix(target);
 $('exportTrack').append(item(t,true));downloadButtons();$('downloads').showModal();
 if(t.scanArt){
  fetch('http://beats.localhost/art/'+version+'/'+t.id,{signal:target.abort.signal}).then(r=>r.ok?r.json():null).then(pics=>{
   if(download!==target||target.version!==version)return;
   if(!Array.isArray(pics))return;
   t.pics=pics;t.scanArt=false;if(!pics[target.pic])target.pic=0;downloadButtons()
  }).catch(()=>{})
 }
}
for(const id of ['downloads','editor'])$(id).addEventListener('close',()=>{
 if(!$('downloads').open&&!$('editor').open)releaseDownload()
});
function busy(state){
 saving=state;
 for(const id of ['refresh','changeFolder','changeSource','auto','saveOpen','fullSave'])$(id).disabled=state;
 for(const btn of $$('[data-act=save],[data-mode]'))btn.disabled=state;
 $('downloadMany').disabled=state||!selected.size;
 if(!state)$('task').hidden=true
}
async function save(mode,items=[current],data=null,target=null){
 if(loading||saving||!items.length)return;
 if(target&&target.version!==version){
  notify(tr('Список обновился. Выбери трек заново.'),true);return
 }
 const id=++exportId;
 const job={id,mode,cover,version,items:items.map(t=>[t.id,target?target.pic:artIndex.get(t.id)||0]),data};
 if(mode==='mp3'&&target?.withFx){
  if(!target.mix)return;
  job.mix=target.mix
 }
 $('downloads').close();$('editor').close();$('toast').hidden=true;busy(true);
 $('job').textContent=tr('Сохранение · ')+items[0].title;
 $('jobProgress').style.width='0%';$('task').hidden=false;
 $('cancel').disabled=true;
 try{
  const result=await window.__TAURI__.core.invoke('export_files',{job});
  if(result.errors)notify(tr('Сохранено ')+result.done+tr(', ошибок ')+result.errors+'. '+localError(result.firstError),true,result.done>0);
  else if(result.cancelled)notify(tr('Отменено. Сохранено файлов — ')+result.done,false,result.done>0);
  else notify(result.done===1?tr('Сохранено · ')+result.file:tr('Сохранено файлов — ')+result.done,false,true);
  return result
 }catch(e){notify(localError(String(e)),true)}
 finally{if(id===exportId)busy(false)}
}
on('mp3',()=>{if(download)save('mp3',[download.track],null,download)});
on('saveBg',()=>{if(download)save('bg',[download.track],null,download)});
$$('[data-mode]').forEach(n=>n.onclick=()=>save(n.dataset.mode,[...selected]));
function failed(msg){
 $('refresh').classList.remove('spinning');loading=false;$('status').classList.remove('connected');opening.error();
 $('loadTitle').textContent=tr('Медиатека недоступна');$('loadText').textContent=localError(msg);
 $('recover').hidden=false;
 $('progress').parentElement.hidden=true
}
const connected=window.__TAURI__.event.listen('reply',async e=>{
 const m=e.payload;
 switch(m.type){
  case 'deepLink':window.aoiMoments?.openLink(m.url);break;
  case 'toggle':if(!loading)toggle();break;
  case 'previous':if(!loading)move(-1,true);break;
  case 'next':if(!loading)move(1,true);break;
  case 'lyricProgress':window.aoiLyrics?.progress(m);break;
  case 'compact':document.body.classList.toggle('compact',m.compact);window.dispatchEvent(new Event('aoi-display'));$('mini').title=m.compact?tr('Развернуть (Ctrl M)'):tr('Мини-плеер поверх окон (Ctrl M)');break;
  case 'config':
   window.dispatchEvent(new CustomEvent('aoi-edition',{detail:!!m.installed}));
   setText('output',m.folder);setText('source',m.root);$('open').title=m.folder;
   $('status').title=m.root+tr(' · Сменить папку');$('auto').hidden=true;if(m.kind)$('sourceKind').textContent=m.kind;break;
  case 'choices':sourceChoices(m);break;
  case 'loading':
   if(current&&!loading)saveSession();
   loading=true;hideMenus();$('prefs').close();$('connect').close();$('toast').hidden=true;
   $('loadTitle').textContent=tr('Собираю медиатеку');$('loadText').textContent=tr('Ищу треки и коллекции…');
   $('refresh').classList.add('spinning');opening.start();
   $('recover').hidden=true;$('loader').hidden=false;break;
  case 'progress':
   opening.update(m.current,m.total);break;
  case 'loaded':
   try {
    version=m.version;
    const db=await (await fetch('http://beats.localhost/library')).json();
    if(!db.tracks.length){failed(tr('В этой папке пока нет карт со звуком или фонами.'));return}
    const keep=root===db.root?current?.key:null;
    if(current)savePosition();
    if(!keep){$('query').value='';$('clear').hidden=true}
    gameKind=db.kind;root=db.root;rows=db.tracks;selected.clear();artIndex.clear();multi=false;rows.forEach(librarySearch.index);initLibrary(db);

    sourceSummary(db.sets);
    $('status').classList.add('connected');
    $('refresh').classList.remove('spinning');opening.finish();loading=false;document.body.classList.remove('boot');sortRows();restorePlayer(keep);setStage(Boolean(keep&&document.body.classList.contains('stage')));
    window.dispatchEvent(new Event('aoi-ready'));
    if(m.note)notify(m.note,true);
    else if(version>1||justSelected){
     const tracks=rows.reduce((n,t)=>n+(t.hasAudio?1:0),0);
     notify(tr('Загружено · ')+fmt(tracks)+' '+countName(tracks,[tr('трек'),tr('трека'),tr('треков')])+' · '+fmt(sets.length)+' '+countName(sets.length,[tr('коллекция'),tr('коллекции'),tr('коллекций')]))
    }
    justSelected=false;
   }catch(err){failed(tr('Не удалось открыть список. ')+err.message)}
   break;
  case 'updated':await applyChanges(m.version);break;
  case 'loadError':failed(m.error);break;
  case 'saving':
   if(!saving||m.id!==exportId)break;
   $('cancel').disabled=false;
   $('job').textContent=(m.percent!=null?m.percent+'% · ':m.total>1?m.done+' / '+m.total+' · ':tr('Сохранение · '))+m.title;
   $('jobProgress').style.width=(m.percent??(m.total===1?52:100*m.done/m.total))+'%';break;
  case 'notice':notify(m.text);break;
  case 'error':notify(m.error,true);break;
 }
});
const canvas=$('crop'),ctx=canvas.getContext('2d',{alpha:false});
let cx=.5,cy=.5,drag=null,outputW=0,outputH=0,cropFrame=0;
function redraw(){
 if(cropFrame)return;
 cropFrame=requestAnimationFrame(()=>{
  cropFrame=0;
  const source=download?.image;
  if(!$('editor').open||!source||!outputW)return;
  const iw=source.naturalWidth,ih=source.naturalHeight;
  const k=Math.max(outputW/iw,outputH/ih)*$('zoom').value/100,sw=outputW/k,sh=outputH/k;
  const x=Math.min(iw-sw,Math.max(0,iw*cx-sw/2)),y=Math.min(ih-sh,Math.max(0,ih*cy-sh/2));
  cx=(x+sw/2)/iw;cy=(y+sh/2)/ih;
  ctx.fillStyle='#111116';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(source,x,y,sw,sh,0,0,canvas.width,canvas.height);
  $('zoomLevel').textContent=$('zoom').value+'%';bar('zoom')
 })
}
function reset(){cx=cy=.5;$('zoom').value=100;redraw()}
function resize(w,h){
 const ok=[w,h].every(n=>Number.isInteger(n)&&n>=64&&n<=4096);
 $('saveBanner').disabled=!ok;
 if(!ok){outputW=0;$('sizeLabel').textContent=tr('Укажи от 64 до 4096 пикселей');return}
 outputW=w;outputH=h;
 const ratio=Math.min(1,1100/w,820/h);
 canvas.width=Math.max(1,Math.round(w*ratio));canvas.height=Math.max(1,Math.round(h*ratio));
 canvas.style.width='min(100%, '+43*w/h+'vh)';
 canvas.style.height='auto';$('sizeLabel').textContent=w+' × '+h+'  ·  JPG';reset()
}
on('banner',async()=>{
 const target=download;
 if(!target||target.opening)return;
 target.opening=true;downloadButtons();
 const picture=target.image=new Image();
 picture.crossOrigin='anonymous';picture.decoding='async';
 picture.src='http://beats.localhost/image/'+target.version+'/'+target.track.id+'/'+target.pic;
 try{
  await picture.decode();
  if(download!==target||!$('downloads').open)return;
  $('downloads').close();$('editor').showModal();$('sizes').querySelector('.chosen').click()
 }catch{
  if(download===target&&$('downloads').open)notify(tr('Не получилось открыть фон этой карты.'),true)
 }finally{
  target.opening=false;if(download===target)downloadButtons()
 }
});
$('editor').addEventListener('close',()=>{
 if($('editor').open)return;
 cancelAnimationFrame(cropFrame);cropFrame=0;drag=null;canvas.width=canvas.height=1
});
on('reset',reset);$('zoom').oninput=redraw;
$$('[data-size]').forEach(b=>b.onclick=()=>{
 $$('[data-size]').forEach(n=>n.classList.toggle('chosen',n===b));
 const [w,h]=b.dataset.size.split(',').map(Number);$('custom').hidden=!!w;
 resize(w||+$('cw').value,h||+$('ch').value)
});
$('cw').oninput=$('ch').oninput=()=>resize(+$('cw').value,+$('ch').value);
canvas.onpointerdown=e=>{
 if(!outputW||!download?.image)return;
 const {naturalWidth:iw,naturalHeight:ih}=download.image;
 const k=Math.max(outputW/iw,outputH/ih)*$('zoom').value/100;
 drag={x:e.clientX,y:e.clientY,cx,cy,dx:outputW/canvas.clientWidth/k/iw,dy:outputH/canvas.clientHeight/k/ih};
 canvas.setPointerCapture(e.pointerId)
};
canvas.onpointermove=e=>{if(drag){cx=drag.cx-(e.clientX-drag.x)*drag.dx;cy=drag.cy-(e.clientY-drag.y)*drag.dy;redraw()}};
canvas.onlostpointercapture=()=>drag=null;
canvas.onwheel=e=>{e.preventDefault();$('zoom').value=+$('zoom').value-Math.sign(e.deltaY)*8;redraw()};
on('saveBanner',()=>{
 if(download&&outputW)save('banner',[download.track],JSON.stringify([outputW,outputH,cx,cy,+$('zoom').value/100]),download)
});

'use strict';
function paintCursor(){
 const input=$('query');
 for(const [i,row] of visible)row.classList.toggle('pointed',i===searchCursor);
 if(searchCursor>=0&&visible.has(searchCursor))input.setAttribute('aria-activedescendant','result-'+searchCursor);
 else input.removeAttribute('aria-activedescendant');
 const typing=document.activeElement===input&&input.value&&shown.length;
 $('searchHint').textContent=typing?'↑ ↓  ↵':'Ctrl K'
}
$('query').addEventListener('focus',paintCursor);
$('query').addEventListener('blur',paintCursor);
function searchKey(e){
 if(e.isComposing)return;
 if(e.key==='Escape'){
  if($('query').value)$('clear').click();else $('query').blur();
  return
 }
 if(!shown.length)return;
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){
  e.preventDefault();
  searchCursor=Math.max(0,Math.min(shown.length-1,searchCursor+(e.key==='ArrowDown'?1:-1)));
  ensureLine(scrollEl,rh,searchCursor);render();paintCursor()
 }
 if(e.key==='Enter'&&!e.repeat){
  e.preventDefault();
  const t=shown[Math.max(searchCursor,0)];
  if(e.shiftKey){enqueue(t,true);return}
  $('query').blur();pick(t,true);follow(t)
 }
}
function ensureLine(pane,h,i){
 const top=i*h;
 if(top<pane.scrollTop)pane.scrollTop=top;
 else if(top+h>pane.scrollTop+pane.clientHeight)pane.scrollTop=top+h-pane.clientHeight
}
function trackLinks(t){
 $('title').title=t.title+' · '+tr('Найти текущий трек')+' (Ctrl L)';
 $('artist').title=t.artist+' · '+tr('Треки исполнителя');
 const mapper=$('mapper'),linked=t.setId>0&&t.setId<=4294967295;
 mapper.classList.toggle('linked',linked);
 if(linked){mapper.tabIndex=0;mapper.setAttribute('role','button');mapper.title=tr('Открыть карту на osu!')}
 else{mapper.removeAttribute('tabindex');mapper.removeAttribute('role')}
}
function openMap(t){
 if(t?.setId>0&&t.setId<=4294967295)window.__TAURI__.core.invoke('open_beatmap',{id:t.setId}).catch(()=>notify(tr('Не удалось открыть карту.'),true))
}
function fullLibrary(query){
 setStage(false);if(multi)chooseMode(false);
 window.catalogInput?.(false);
 $('query').value=query;$('clear').hidden=!query;$('all').click()
}
function songsBy(t){
 if(!t)return;
 fullLibrary(t.artist);$('query').focus();$('query').select()
}
function locateCurrent(){
 if(!current||loading||document.body.classList.contains('compact'))return;
 setStage(false);
 if(!shown.includes(current))fullLibrary('');
 const i=shown.indexOf(current);
 if(i===-1)return;
 scrollEl.scrollTop=Math.max(0,(i+.5)*rh-scrollEl.clientHeight/2);
 render();const row=visible.get(i);
 if(row)motion(row,[{background:'var(--wash)'},{background:'var(--hover)'},{background:'var(--wash)'}],490)
}
for(const [id,action] of [['title',locateCurrent],['artist',()=>songsBy(current)],['mapper',()=>openMap(current)]]){
 const node=$(id);node.onclick=action;
 node.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();action()}}
}
function enqueue(t,next){
 if(window.aoiParty?.following)return window.aoiParty.request(t);
 if(!t?.hasAudio){notify(tr('Нет аудиофайла.'),true);return}
 forgetQueueEdit();
 const old=up.indexOf(t,manual);if(old!==-1)up.splice(old,1);
 up.splice(next?0:manual,0,t);manual++;queueChanged();
 notify((next?tr('Дальше · '):tr('В очереди · '))+t.title)
}
let queueBackup=null;
function forgetQueueEdit(){queueBackup=null;$('undoQueue').hidden=true}
function rememberQueue(){
 queueBackup={songs:up.slice(),manual,version,token};$('undoQueue').hidden=false
}
on('undoQueue',()=>{
 if(queueBackup&&queueBackup.token===token&&queueBackup.version===version){
  up=queueBackup.songs;manual=queueBackup.manual;queueChanged()
 }
 forgetQueueEdit()
});
on('saveQueue',()=>showShelves([current,...up].filter(t=>t?.hasAudio)));
window.addEventListener('aoi-account-out',forgetQueueEdit);
window.addEventListener('aoi-track',forgetQueueEdit);
function canSortShelf(){return !multi&&books.includes(scope)&&!$('query').value.trim()&&shown.length>1}
function bindHandle(row,t,i){
 row.position=i;
 if(!row.grip&&canSortShelf()){
  row.grip=makeHandle(false);row.prepend(row.grip)
 }
 if(row.grip){
  row.grip.hidden=!canSortShelf();
  row.grip.title=tr('Перетащи или используй стрелки ↑ ↓')
 }
}
function makeHandle(queue){
 const handle=control('grip',tr('Перетащи или используй стрелки ↑ ↓'),e=>e.stopPropagation());
 handle.classList.add('handle');
 handle.onpointerdown=e=>beginDrag(e,queue,handle.parentElement);
 handle.onkeydown=e=>{
  if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
  e.stopPropagation();e.preventDefault();
  const line=handle.parentElement,i=line.position,n=(queue?up:shown).length;
  const to=e.key==='Home'?0:e.key==='End'?n-1:i+(e.key==='ArrowDown'?1:-1);
  if(!reorder(queue,i,to,line.song))return;
  ensureLine(queue?queuePane:scrollEl,queue?queueHeight:rh,to);
  if(queue)repaintQueue();else render();
  (queue?queuedRows:visible).get(to)?.querySelector('.handle')?.focus({preventScroll:true})
 };
 return handle
}
function reorder(queue,from,to,t){
 const list=queue?up:shown;
 if(from===to||to<0||to>=list.length||list[from]!==t)return false;
 if(queue){
  rememberQueue();
  up.splice(from,1);up.splice(to,0,t);
  if(from<manual&&to>=manual)manual--;
  else if(from>=manual&&to<=manual)manual++;
  queueChanged()
 }else{
  if(!canSortShelf())return false;
  const keys=scope.keys,a=keys.indexOf(t.key),b=keys.indexOf(list[to].key);
  if(a<0||b<0)return false;
  keys.splice(a,1);keys.splice(b,0,t.key);
  write('books',books);filter(true)
 }
 return true
}
// Capture on the viewport, since the originating row can be recycled during a drag.
let cancelDrag=null;
function beginDrag(e,queue,line){
 if(e.button!==0||!e.isPrimary||!queue&&!canSortShelf())return;
 e.preventDefault();e.stopPropagation();cancelDrag?.();
 const pane=queue?queuePane:scrollEl,items=queue?up:shown,h=queue?queueHeight:rh;
 const {position:from,song}=line,n=items.length;
 if(n<2||items[from]!==song)return;
 const ptr=e.pointerId,box=pane.getBoundingClientRect();
 const ghost=el('div','dragGhost row'),label=el('div','grow');
 label.append(el('strong','el',song.title),el('small','el',song.artist));
 ghost.innerHTML=ico('grip');ghost.append(label);ghost.style.width=Math.max(160,box.width-22)+'px';
 const marker=el('div','dropMark');
 (queue?$('lineup'):document.body).append(ghost,marker);
 marker.style.width=ghost.style.width;marker.style.left=ghost.style.left=(box.left+8)+'px';
 let y=e.clientY,to=from,frame=0,last=null;
 function place(){
  frame=0;
  if((queue?up:shown)!==items||items.length!==n||items[from]!==song){finish(false);return}
  const dt=performance.now(),step=Math.min(2,(dt-(last||dt-16))/16);last=dt;
  const edge=Math.min(45,box.height/4);
  const delta=Math.min(0,y-box.top-edge)+Math.max(0,y-box.bottom+edge);
  const prev=pane.scrollTop;
  if(delta)pane.scrollTop+=Math.sign(delta)*Math.ceil(Math.min(26,Math.abs(delta)*.36)*step);
  if(pane.scrollTop!==prev)frame=requestAnimationFrame(place);
  to=Math.max(0,Math.min(n-1,Math.floor((y-box.top+pane.scrollTop)/h)));
  ghost.style.top=Math.max(box.top,Math.min(box.bottom-52,y-26))+'px';
  const at=box.top+(to+(to>from?1:0))*h-pane.scrollTop;
  marker.hidden=to===from;marker.style.top=Math.max(box.top,Math.min(box.bottom-2,at))+'px'
 }
 function drag(ev){if(ev.pointerId===ptr){y=ev.clientY;if(!frame)frame=requestAnimationFrame(place)}}
 function release(ev){
  if(ev.pointerId!==ptr)return;
  to=Math.max(0,Math.min(n-1,Math.floor((ev.clientY-box.top+pane.scrollTop)/h)));
  finish(ev.clientX>=box.left-12&&ev.clientX<=box.right+12)
 }
 function escape(ev){if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();finish(false)}}
 function abort(){finish(false)}
 function finish(commit){
  if(cancelDrag!==abort)return;
  cancelDrag=null;cancelAnimationFrame(frame);ghost.remove();marker.remove();pane.classList.remove('moving');
  pane.removeEventListener('pointermove',drag);pane.removeEventListener('pointerup',release);
  pane.removeEventListener('lostpointercapture',abort);window.removeEventListener('blur',abort);
  window.removeEventListener('keydown',escape,true);window.removeEventListener('resize',abort);
  if(pane.hasPointerCapture(ptr))pane.releasePointerCapture(ptr);
  if(commit&&(queue?up:shown)===items&&n===items.length)reorder(queue,from,to,song)
 }
 cancelDrag=abort;pane.setPointerCapture(ptr);pane.classList.add('moving');
 pane.addEventListener('pointermove',drag);pane.addEventListener('pointerup',release);
 pane.addEventListener('lostpointercapture',abort);window.addEventListener('blur',abort);
 window.addEventListener('keydown',escape,true);window.addEventListener('resize',abort);place()
}
function removeFromShelf(t){
 if(!books.includes(scope))return;
 const b=scope,at=b.keys.indexOf(t.key);if(at===-1)return;
 b.keys.splice(at,1);write('books',books);filter(true);
 notify(tr('Убрано из плейлиста · ')+t.title);
 const undo=$('undoLibrary');undo.hidden=false;
 const owner=localStorage.aoiActive;
 undo.onclick=()=>{
  const book=books.find(v=>v===b||b.id&&v.id===b.id);
  if(owner===localStorage.aoiActive&&book&&!book.keys.includes(t.key)){
   book.keys.splice(at,0,t.key);write('books',books);if(book===scope)filter(true)
  }
  $('dismiss').click()
 }
}
function addTo(b){
 const count=b.keys.length;
 b.keys=[...new Set(b.keys.concat(addTargets.map(t=>t.key)))];write('books',books);
 $('shelves').close();if(scope===b)filter(true);
 notify(b.keys.length===count?tr('Уже в плейлисте'):tr('Добавлено в «')+b.name+'»')
}
function releaseShelves(){
 for(const img of $('shelfRows').querySelectorAll('img[data-src]'))releaseThumb(img);
 $('shelfRows').replaceChildren()
}
function renderShelves(){
 const pane=$('shelfRows'),adding=addTargets.length>0;
 releaseShelves();
 const query=librarySearch.clean($('shelfQuery').value);
 for(const b of books){
  if(query&&!librarySearch.clean(b.name).includes(query))continue;
  const tracks=b.keys.map(k=>byKey.get(k)).filter(Boolean);
  const line=el('div','row shelf');
  const go=el('button','grow'),cover=el('span','mosaic');
  const art=[];
  for(const t of tracks){
   if(t.pics.length||t.scanArt)art.push(t);
   if(art.length===4)break
  }
  if(art.length){
   if(art.length===4)cover.classList.add('grid');
   for(const t of art.length===4?art:art.slice(0,1))cover.append(thumbnail(t,artIndex.get(t.id)||0))
  }else cover.innerHTML=ico('list');
  const n=tracks.length,labels=el('span','grow');
  const count=fmt(n)+' '+countName(n,[tr('трек'),tr('трека'),tr('треков')]);
  labels.append(el('strong','el',b.name),el('small','el',n===b.keys.length?count:fmt(n)+tr(' из ')+fmt(b.keys.length)+tr(' на устройстве')));
  go.append(cover,labels);go.onclick=()=>adding?addTo(b):browseShelf(b);line.append(go);
  if(adding)go.insertAdjacentHTML('beforeend',ico('plus'));
  else{
   const first=tracks.find(t=>t.hasAudio);
   if(first)line.append(control('play',tr('Включить плейлист'),()=>{browseShelf(b);pick(first,true);follow(first)}));
   line.append(control('pencil',tr('Изменить'),()=>{
    editing=b;$('newName').value=b.name;$('deleteList').textContent=tr('Удалить плейлист');$('changeList').showModal()
   }))
  }
  pane.append(line)
 }
 if(!pane.children.length)pane.append(el('p','noBooks',books.length?tr('Ничего не нашлось.'):tr('Создай первый плейлист. Добавлять треки можно через меню ••• или правой кнопкой мыши.')))
}
function showShelves(targets=[]){
 addTargets=[...new Set(targets)];
 const add=addTargets.length>0;
 $('shelfShortcuts').hidden=add;$('findShelf').hidden=books.length<6;
 $('shelfTitle').textContent=add?tr('В плейлист · ')+fmt(addTargets.length):tr('Плейлисты');
 $('shelfQuery').value='';$('listName').value='';
 renderShelves();if(!$('shelves').open)$('shelves').showModal();$('shelfRows').scrollTop=0
}
$('shelfQuery').oninput=renderShelves;
on('shelfHistory',()=>browseShelf(historyList));
$('shelves').addEventListener('close',()=>{if(!$('shelves').open){releaseShelves();addTargets=[]}});
$('lineup').addEventListener('close',()=>cancelDrag?.());

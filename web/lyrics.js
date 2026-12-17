'use strict';
window.aoiLyrics=(()=>{
 const {parse,link,active}=aoiLrc, cinema=$('immersion');
 const invoke=(mode,data={},job=0)=>window.__TAURI__.core.invoke('lyrics',{mode,data,job});
 const scope=()=>({version,id:current.id});
 const empty=()=>({lines:[],delay:0,source:'',draft:false});
 const visible=()=>dialog.open||cinema.open&&cinema.classList.contains('singing');
 const timed=()=>record.lines[0]?.t!=null;
 const aligning=mode=>mode==='light'||mode==='karaoke';
 const words=()=>record.lines.filter(l=>l.words?.length).length;
 let record=empty(),key='',loadingKey,epoch=0,controller,task,packs={},timer,previous,results=[],busy=false;
 let serial=Date.now(),dbPromise,feedback='',showRoma=store.romanize!=='off';
 let frame=0,idx=-2,manual=false,returnTimer,lastTime=-1,tapping;
 function storage(){
  if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
   const open=indexedDB.open('aoi.lyrics',1);
   open.onupgradeneeded=()=>open.result.createObjectStore('audio');
   open.onsuccess=()=>resolve(open.result);
   open.onerror=()=>reject(open.error)
  });
  return dbPromise
 }
 async function cache(id,value){
  const db=await storage();
  return new Promise((resolve,reject)=>{
   const tx=db.transaction('audio',value===undefined?'readonly':'readwrite'),table=tx.objectStore('audio');
   const request=value===undefined?table.get(id):value===null?table.delete(id):table.put(value,id);
   tx.oncomplete=()=>resolve(request.result);tx.onabort=()=>reject(tx.error)
  })
 }
 function persist(){
  if(!key)return;
  const id=key;
  cache(id,record.lines.length||record.delay?record:null).catch(()=>{
   if(key===id)note(say('Не удалось сохранить на диск','Could not save to disk'))
  })
 }
 function set(next,undo=true){
  if(undo)previous=record;
  record=next;results=[];menu.hidden=true;
  feedback='';persist();paint()
 }
 function cancelSearch(){
  controller?.abort();controller=null;busy=false
 }
 function cancel(){
  if(!task)return;
  clearTimeout(autoTimer);processed=true;
  const {job,original}=task;task=null;
  window.__TAURI__.core.invoke('lyrics_cancel',{job}).catch(()=>{});
  if(original)record=original;
  feedback='';paint()
 }
 function depart(){
  tapping=null;attempted=false;stopAhead();stopPreflight();
  epoch++;clearTimeout(timer);cancelSearch();
  if(task&&!task.install)cancel();
  clearTimeout(autoTimer);processed=false;
  loadingKey=null;key='';record=empty();previous=null;feedback='';results=[];menu.hidden=true;
  $('lyricClipOption').hidden=true;$('clipLyrics').checked=false;
  if(visible()){
   cover.removeAttribute('src');paint();
   queueMicrotask(()=>{if(!current){dialog.close();cinema.close()}})
  }
 }
 const metaTitle=s=>s.replace(/\s*[\[(](?:tv\s*(?:size|ver\.?)?|short(?: ver\.?)?|cut(?: ver\.?)?|sped up|nightcore)[\])]\s*/gi,' ').trim();
 async function load(){
  if(!current?.hasAudio||key)return;
  if(loadingKey)return loadingKey;
  const rev=epoch;
  loadingKey=(async()=>{
   try{
    const hash=await invoke('hash',scope());
    if(!hash||rev!==epoch)return;
    const saved=await cache(hash);
    if(rev!==epoch)return;
    key=hash;
    if(saved)record=saved;
    if(visible())paint();
    clipCheck()
   }catch{
    if(rev===epoch)note(say('Не удалось открыть локальный кэш','Local cache unavailable'))
   }finally{if(rev===epoch)loadingKey=null}
  })();
  return loadingKey
 }
 const warm=new Map(), auto=()=>store.findLyrics==='on';
 let aheadTimer,preparing,attempted=false,waitingForAudio;
 const clean=s=>norm(s).replace(/[^\p{L}\p{N}]/gu,'');
 const artistName=s=>s.split(/\s+(?:feat\.|ft\.)\s+/i)[0].trim();
 function identities(t){
  const first=[metaTitle(t.title),artistName(t.artist)];
  const other=[metaTitle(t.originalTitle||t.title),artistName(t.originalArtist||t.artist)];
  return first.join('|')===other.join('|')?[first]:[first,other]
 }
 async function lookup(t,query,signal){
  const pairs=identities(t);
  let matches=[];
  const [name]=pairs.at(-1);
  if(!query&&name.length>=6)pairs.push([name,'']);
  for(const [title,artist] of pairs){
   if(!title)continue;
   if(!artist&&matches.length)break;
   const params=new URLSearchParams(query?{q:query.slice(0,180)}:artist?{track_name:title.slice(0,180),artist_name:artist.slice(0,140)}:{track_name:title.slice(0,180)});
   const res=await fetch('https://lrclib.net/api/search?'+params,{signal,credentials:'omit',referrerPolicy:'no-referrer'});
   if(!res.ok)throw Error();
   const data=await res.json();
   if(signal.aborted)throw Error();
   for(const x of data){
    if(!(x.syncedLyrics||x.plainLyrics)||matches.some(m=>m.id===x.id))continue;
    const exact=pairs.some(([name,by])=>by&&clean(x.trackName)===clean(name)&&clean(artistName(x.artistName))===clean(by));
    matches.push({...x,exact})
   }
   if(query||matches.some(x=>x.exact&&x.syncedLyrics))break
  }
  return matches
 }
 function received(data,manual=false){
  const duration=ready&&isFinite(player.duration)?player.duration:current.duration||current.seconds;
  const matches=data.map(x=>({...x,diff:Math.abs(duration-x.duration)}))
   .sort((a,b)=>Number(b.exact)-Number(a.exact)||a.diff-b.diff);
  const closest=matches.find(x=>x.exact&&x.diff<=2&&x.syncedLyrics)||matches.find(x=>x.exact);
  if(!manual&&!record.lines.length&&closest){use(closest);return}
  results=matches.slice(0,12);
  if(results.length&&dialog.open)openMenu(true);
  else if(!results.length)note(say('Совпадений нет. Попробуй другое название или файл.','No matches. Try another title or import a file.'))
 }
 function stopAhead(){
  clearTimeout(aheadTimer);preparing?.abort();preparing=null
 }
 let autoTimer,preflight,processed=false;
 const autoWords=()=>auto()&&store.lyricWords==='on';
 const autoDraft=()=>autoWords()&&store.lyricDraft==='on';
 function stopPreflight(){
  if(!preflight)return;
  const job=preflight.job;preflight=null;
  window.__TAURI__.core.invoke('lyrics_cancel',{job}).catch(()=>{})
 }
 // Automatic analysis is opt-in. Never scan the library or run concurrent models.
 function planWords(){
  clearTimeout(autoTimer);
  if(!autoWords()||!key||task||processed||player.paused)return;
  const rev=epoch;
  autoTimer=setTimeout(async()=>{
   if(!packs.dictation)packs=await invoke('status').catch(()=>({}))||{};
   if(!packs.dictation||rev!==epoch||!autoWords()||player.paused||processed||busy||task||tapping||!menu.hidden)return;
   if(!record.lines.length&&(!attempted||!autoDraft()||results.length))return;
   if(record.analysed||words())return;
   processed=true;
   if(timed())work('light',true);
   else if(!record.lines.length)work('dictation',true);
   else if(record.source==='LRCLIB')work('match',true)
  },950)
 }
 async function prepareNext(){
  const song=up[0],slot=warm.get(song);
  if(!slot||slot.tried||slot.hash===key||task||preflight||player.paused||!autoWords()||!packs.dictation)return;
  const versionNow=version;
  let base=slot.saved;
  if(!base){
   const match=slot.found?.find(x=>x.exact&&x.syncedLyrics&&Math.abs(song.seconds-x.duration)<=2);
   if(!match)return;
   try{base={...empty(),source:'LRCLIB',lines:parse(match.syncedLyrics)}}catch{return}
  }
  if(!base.lines.length||base.analysed||base.lines[0].t==null||base.lines.some(l=>l.words))return;
  slot.tried=true;
  const job=++serial;preflight={job,song};controls();
  try{
   const lines=await invoke('light',{version:versionNow,id:song.id,position:0,lines:base.lines,language:store.lyricLang||''},job);
   if(preflight?.job!==job||version!==versionNow||!lines?.length||song!==up[0])return;
   slot.saved={...base,lines,analysed:true};
   await cache(slot.hash,slot.saved)
  }catch{/* Foreground playback can still use the original lines. */}
  finally{if(preflight?.job===job){preflight=null;controls()}}
 }
 function ahead(){
  clearTimeout(aheadTimer);
  if(!auto())return;
  const rev=epoch;
  aheadTimer=setTimeout(async()=>{
   if(!auto()||epoch!==rev||player.paused||preparing||!navigator.onLine)return;
   if(busy){ahead();return}
   const planned=up.slice(0,2).filter(t=>t!==current&&t.hasAudio);
   for(const t of warm.keys())if(!planned.includes(t))warm.delete(t);
   const song=planned.find(t=>!warm.has(t));
   if(!song){prepareNext();return}
   const c=preparing=new AbortController(),timeout=setTimeout(()=>c.abort(),8000);
   try{
    const hash=await invoke('hash',{version,id:song.id});
    if(c.signal.aborted||rev!==epoch||!hash)return;
    const saved=await cache(hash);
    if(c.signal.aborted||rev!==epoch)return;
    const found=saved?null:await lookup(song,'',c.signal);
    if(!c.signal.aborted&&epoch===rev){warm.set(song,{hash,saved,found});prepareNext()}
   }catch{return}
   finally{clearTimeout(timeout);if(c===preparing)preparing=null}
   ahead()
  },2400)
 }
 function enable(on){
  store.findLyrics=on?'on':'off';
  if(!on){store.lyricWords='off';store.lyricDraft='off';stopAhead();stopPreflight();warm.clear();clearTimeout(timer);cancelSearch();if(task?.automatic)cancel();controls();return}
  attempted=false;schedule();ahead()
 }
 function schedule(){
  clearTimeout(timer);
  if(!current?.hasAudio||(!visible()&&(!auto()||player.paused)))return;
  const rev=epoch;
  timer=setTimeout(async()=>{
   await load();
   if(epoch!==rev)return;
   if(auto()&&!attempted&&!record.lines.length&&!task&&!busy&&(visible()||!player.paused))search();
   else planWords();
   ahead()
  },key?0:65)
 }
 function enterTrack(){
  waitingForAudio=null;
  const item=warm.get(current);
  if(item&&auto()&&current.hasAudio){
   warm.delete(current);key=item.hash;
   if(item.saved)record=item.saved;
   else if(item.found?.length){
    attempted=true;
    if(ready||current.duration)received(item.found);
    else waitingForAudio={epoch,data:item.found}
   }
  }
  paint();schedule()
 }
 async function search(query=''){
  cancelSearch();clearTimeout(timer);stopAhead();
  const rev=epoch,c=controller=new AbortController();
  const timeout=setTimeout(()=>c.abort(),9000);
  attempted=true;busy=true;feedback='';results=[];menu.hidden=true;controls();
  try{
   await load();
   if(c!==controller||rev!==epoch)return;
   const data=await lookup(current,query,c.signal);
   if(c!==controller||rev!==epoch)return;
   received(data,!!query)
  }catch{
   if(c===controller)note(say('LRCLIB недоступен. Можно открыть файл.','LRCLIB unavailable. You can import a file.'))
  }finally{
   clearTimeout(timeout);
   if(c===controller){busy=false;controller=null;controls()}
   if(rev===epoch){ahead();planWords()}
  }
 }
 function use(x){
  cancelSearch();
  try{
   const synced=x.diff<=2&&x.syncedLyrics;
   const lines=parse(synced||x.plainLyrics||x.syncedLyrics).map(l=>synced?l:{text:l.text,t:null});
   if(!lines.length)throw Error();
   set({...empty(),source:'LRCLIB',lines});
   if(!timed()&&dialog.open&&!auto())openMenu()
  }catch{note(say('Не удалось прочитать текст','Could not read lyrics'))}
 }
 async function imported(file,translation){
  const rev=epoch;
  clearTimeout(timer);cancelSearch();
  try{
   if(!file||file.size>700000)throw Error();
   const parsed=parse(await file.text());
   await load();
   if(rev!==epoch||task)return;
   if(!parsed.length)throw Error();
   if(translation){
    const lines=link(record.lines,parsed);
    if(!lines)return note(say('Нужны те же метки времени или число строк','Use matching timestamps or the same number of lines'));
    set({...record,lines})
   }else set({...empty(),source:file.name.split('.').pop().slice(0,5).toUpperCase(),lines:parsed})
  }catch{note(say('Проверь формат и размер файла','Check the file format and size'))}
 }
 function choose(translation=false){
  const file=el('input','');file.type='file';file.accept='.txt,.lrc,.ttml,.xml';
  const rev=epoch;
  file.onchange=()=>{if(rev===epoch&&file.files[0])imported(file.files[0],translation)};file.click()
 }
 async function work(mode,automatic=false){
  if(task||!current?.hasAudio)return;
  clearTimeout(autoTimer);stopPreflight();
  const install=mode.startsWith('install-'),job=++serial;
  clearTimeout(timer);cancelSearch();
  task={mode,job,install,automatic,original:install?null:record,percent:0};
  feedback='';menu.hidden=true;controls();
  if(aligning(mode))record={...record,lines:record.lines.slice()};
  try{
   const data=install?{}:{...scope(),position:player.currentTime||0,lines:record.lines,language:store.lyricLang||''};
   const out=await invoke(mode,data,job);
   if(task?.job!==job)return;
   const original=task.original;task=null;
   if(install){
    packs=await invoke('status');if(dialog.open)openMenu(false,true)
   }else if(!out?.length){
    record=original;paint();note(say('Вокал не удалось уверенно сопоставить','No reliable vocal match'))
   }else{
    record=original;
    const next=mode==='dictation'?{...empty(),source:'Whisper',draft:true}:{...record};
    if(mode==='match'){next.delay=0;next.matched=original.lines.length}
    if(aligning(mode))next.analysed=true;
    set({...next,lines:out});
    if(automatic&&!aligning(mode)&&autoWords())work('light',true);
    if(aligning(mode)&&!words())note(say('Надёжных меток слов нет. Оставлена построчная разметка.','No reliable words. Line timing kept.'))
   }
  }catch(e){
   if(task?.job!==job)return;
   if(task.original)record=task.original;
   task=null;paint();
   note(String(e).includes('low memory')?say('Освободи память для анализа','Free more memory for analysis'):
    install?say('Не удалось загрузить. Проверь интернет и место на диске.','Download failed. Check connection and disk space.'):
    say('Анализ не удался. Проверь аудио и модули.','Analysis failed. Check audio and models.'))
  }finally{controls();if(!task&&autoWords())prepareNext()}
 }
 function progress({job,event}){
  if(task?.job!==job)return;
  task.percent=event.percent??event;
  if(event.partial&&aligning(task.mode)){
   record.lines.splice(event.index,event.partial.length,...event.partial);
   if(visible()){
    event.partial.forEach((l,i)=>rail.children[event.index+i]?.replaceWith(verse(l)));
    if(!manual)resume()
   }
  }
  controls()
 }
 const dialog=el('dialog',''),layer=el('section','verses'),rail=el('div','stanzas');
 const menu=el('aside','lyricMenu'),status=el('span','lyricStatus el'),tip=el('div','lyricHint');
 const btn=(name,action,icon)=>glowButton(name,action,icon?'icon':'plain',icon);
 const title=el('h2','el'),artist=el('p','el'),art=el('div','bookArt'),cover=el('img','');
 const seek=el('input',''),clockNow=el('span',''),duration=el('span','');
 const play=btn('',toggle,'play'),prev=btn('',()=>move(-1),'prev'),next=btn('',()=>move(1),'next');
 const button=btn('',togglePage,'verses'),big=btn('',toggleCinema,'verses');
 const close=btn('',()=>dialog.close(),'close'),full=btn('',()=>{dialog.close();$('immerse').click();if(cinema.open)toggleCinema()},'focus');
 const settings=btn('',()=>menu.hidden?openMenu():menu.hidden=true,'gear');
 const refine=btn('',()=>{
  if(tapping)return tap();
  if(packs.dictation)work(timed()?'light':'match');
  else openMenu(false,true)
 });
 const halt=btn('',()=>{
  if(tapping){tapping=null;feedback=''}
  else if(task)cancel();
  else if(busy)cancelSearch();
  else stopPreflight();
  controls()
 },'close');
 const follow=btn('',resume,'focus');
 const side=el('div','bookSide'),row=el('div','row bookKeys'),top=el('div','row bookTop');
 const foot=el('div','row bookFoot'),sheet=el('div','bookSheet'),timeline=el('div','row bookClock');
 const heading=el('strong',''),sync=el('span','bookBadge'),tune=el('div','row bookDelay');
 const minus=btn('−',()=>delay(-100)),plus=btn('+',()=>delay(100)),reset=btn('',()=>delay(-record.delay));
 function label(b,text){b.title=text;b.setAttribute('aria-label',text)}
 function locale(){
  label(button,say('Текст песни (L)','Lyrics (L)'));label(big,button.title);
  label(play,tr('Слушать / пауза'));label(prev,tr('Предыдущий трек'));label(next,tr('Следующий трек'));
  label(close,tr('Закрыть'));label(settings,tr('Настройки'));label(full,tr('Режим погружения (F11)'));
  label(seek,tr('Позиция в треке'));label(halt,say('Остановить','Cancel'));
  label(minus,say('На 100 мс раньше','100 ms earlier'));label(plus,say('На 100 мс позже','100 ms later'));
  label(reset,say('Сбросить задержку','Reset delay'));label(follow,say('К текущей строке','Follow playback'));
  heading.textContent=say('Текст песни','Lyrics');dialog.setAttribute('aria-label',heading.textContent)
 }
 dialog.id='songbook';dialog.tabIndex=-1;menu.hidden=true;follow.hidden=true;
 seek.id='bookSeek';seek.type='range';seek.min='0';seek.max='10000';
 $('immerse').before(button);button.id='showLyrics';$('cinemaMode').before(big);big.id='cinemaLyrics';
 art.append(cover);row.append(prev,play,next);timeline.append(clockNow,el('div','grow'),duration);
 side.append(art,title,artist,seek,timeline,row);
 top.append(heading,sync,el('div','grow'),full,close);
 tune.append(minus,reset,plus);foot.append(status,halt,el('div','grow'),refine,tune,settings);
 layer.append(rail);sheet.append(layer,follow);
 dialog.append(top,side,sheet,foot,menu);document.body.append(dialog);locale();
 function note(text){feedback=text;controls()}
 function delay(n){
  record={...record,delay:Math.max(-60000,Math.min(60000,record.delay+n))};
  persist();controls();resume()
 }
 function controls(){
  if(!visible())return;
  const n=record.lines.length;
  const mode=task?.install?say('Загрузка','Downloading'):aligning(task?.mode)?say('Синхронизация','Timing words'):say('Анализ','Analysing');
  halt.hidden=!task&&!busy&&!tapping&&!preflight;tune.hidden=!timed()||!!task||!!tapping;settings.disabled=!!task||busy||!!tapping;
  refine.hidden=!n||!!task||busy||words()>0&&!tapping;
  refine.textContent=tapping?say('Метка · пробел','Tap · Space'):timed()?say('По словам','Sync words'):say('Сопоставить','Match audio');
  label(refine,refine.textContent);
  reset.textContent=(record.delay>0?'+':'')+(record.delay/1000).toFixed(1)+say(' с',' s');
  const matched=record.matched?say('Найдено ','Matched ')+n+'/'+record.matched:'';
  const info=[record.source,matched,words()?say('По словам ','Word timing ')+words()+'/'+n:
   timed()?say('По строкам','Line timing'):n?say('Без меток','No timing'):''].filter(Boolean).join('  ·  ');
  status.textContent=task?mode+'  '+task.percent+'%':busy?say('Ищу в LRCLIB…','Searching LRCLIB…'):feedback||info;
  if(preflight&&!busy&&!task)status.textContent=say('Готовлю следующую песню','Preparing the next song');
  if(tapping)status.textContent=(tapping.times.length+1)+' / '+tapping.parts.length+'   '+tapping.parts[tapping.times.length];
  status.title=status.textContent;sync.hidden=!record.draft;sync.textContent=say('Черновик','Draft');
  if(!n){
   const h=el('strong','',task||busy?status.textContent:say('Найти слова к треку','Find lyrics for this track'));
   const caption=el('p','',feedback||say('Быстрый поиск отправляет в LRCLIB название и исполнителя текущей песни и двух следующих в очереди. Аудио остаётся на компьютере.','Quick search sends LRCLIB the title and artist of the current song and the next two in your queue. Audio stays on this PC.'));
   tip.replaceChildren(h,caption);
   if(!task&&!busy&&dialog.open){
    const find=btn(auto()?say('Повторить поиск','Try again'):say('Включить быстрый поиск','Enable quick search'),()=>auto()?search():enable(true));find.className='mini';
    const files=btn(say('Открыть файл','Import file'),()=>choose());
    const actions=el('div','row');actions.append(find,files);tip.append(actions);
    if(current?.hasAudio){
     if(!auto())tip.append(btn(say('Найти только эту песню','Search this song only'),()=>search()));
     tip.append(btn(say('Распознать на компьютере','Transcribe on this PC'),()=>openMenu(false,true)))
    }
   }
   if(cinema.open)tip.append(btn(say('Открыть текст песни','Open lyrics'),()=>{cinema.close();show()}))
  }
 }
 function openMenu(found=false,local=false){
  if(task)return;
  menu.hidden=false;
  const group=text=>menu.append(el('strong','',text));
  const help=text=>menu.append(el('p','',text));
  const action=(text,fn)=>menu.append(btn(text,fn));
  const option=(text,value,change)=>{
   const l=el('label','row',text),input=el('input','');input.type='checkbox';input.checked=value;
   input.onchange=()=>change(input.checked);l.prepend(input);menu.append(l)
  };
  const top=el('div','row');top.append(el('b','grow',found?'LRCLIB':say('Текст песни','Lyrics')),btn(tr('Закрыть'),()=>menu.hidden=true,'close'));
  menu.replaceChildren(top);
  const localTools=()=>{
   group(say('Обработка на компьютере','On-device tools'));
   help(say('Один трек за раз. При смене трека анализ остановится.','One track at a time. Changing tracks cancels analysis.'));
   if(timed()){
    action(say('Разметить текущую строку пробелом','Tap words in the current line'),()=>startTap(Math.max(0,idx)));
   }
   if(packs.dictation){
    option(say('Готовить слова автоматически','Prepare word timing automatically'),autoWords(),v=>{
     store.lyricWords=v?'on':'off';
     if(v){processed=false;menu.hidden=true;enable(true)}
     else{stopPreflight();clearTimeout(autoTimer);store.lyricDraft='off';controls();openMenu()}
    });
    help(say('Включает быстрый поиск в LRCLIB. Один поток готовит текущий трек, затем следующий.','Enables LRCLIB quick search. One thread prepares this song, then the next.'));
    if(autoWords())option(say('Создавать черновики без совпадений','Draft missing lyrics automatically'),autoDraft(),v=>{
     store.lyricDraft=v?'on':'off';menu.hidden=true;processed=false;planWords()
    });
    const select=el('select','');
    for(const [code,name] of [['',say('Определить язык','Detect language')],['ja','日本語'],['en','English'],['ru','Русский'],['ko','한국어'],['zh','中文'],['es','Español'],['de','Deutsch'],['fr','Français']]){
     select.add(new Option(name,code))
    }
    select.value=store.lyricLang||'';select.onchange=()=>store.lyricLang=select.value;menu.append(select);
    if(timed())action(say('Синхронизировать по словам · 1 поток','Sync each word · 1 thread'),()=>work('light'));
    if(record.lines.length)action(say('Сопоставить строки с этой версией','Match lines to this version'),()=>work('match'));
    action(say('Распознать заново · черновик','Transcribe audio · draft'),()=>work('dictation'))
   }else{
    help(say('Whisper Base · 1 поток. Размечает готовый текст по словам или создаёт черновик на слух. Возможны ошибки.','Whisper Base · 1 thread. Aligns supplied lyrics or transcribes a draft. It can make mistakes.'));
    action(say('Скачать Whisper Base · 235 МБ','Download Whisper Base · 235 MB'),()=>work('install-dictation'))
   }
   if(timed()){
    const extra=el('details','');
    extra.append(el('summary','',say('Дополнительно · HyperSync','Advanced · HyperSync')),
     el('p','',say('Альтернативная разметка для вокала. Требует 6 ГБ свободной памяти. Только некоммерческое использование · CC BY-NC-SA 4.0.','Alternative vocal alignment. Requires 6 GB of available RAM. Non-commercial use only · CC BY-NC-SA 4.0.')),
     packs.karaoke?btn(say('Запустить HyperSync','Run HyperSync'),()=>work('karaoke')):
     btn(say('Скачать HyperSync · 1,47 ГБ','Download HyperSync · 1.47 GB'),()=>work('install-karaoke')));
    menu.append(extra)
   }
   if(record.lines.some(l=>l.roma))option(say('Показывать ромадзи','Show romaji'),showRoma,v=>{showRoma=v;store.romanize=v?'on':'off';paint()});
   else if((packs.karaoke||packs.dictation)&&record.lines.some(l=>/[ぁ-んァ-ン]/.test(l.text)))action(say('Добавить ромадзи','Add romaji'),()=>work('roma'))
  };
  if(local)localTools();
  const form=el('form','row'),input=el('input','');
  input.type='text';input.placeholder=say('Название и исполнитель','Track and artist');input.maxLength=180;
  input.value=metaTitle(current?.title||'');form.append(input,btn(say('Найти','Find'),()=>{}));
  form.onsubmit=e=>{e.preventDefault();search(input.value.trim())};menu.append(form);
  if(found)for(const x of results){
   const name=x.trackName+' · '+x.artistName+'  '+clock(x.duration);
   const item=btn(name,()=>use(x));item.className='plain lyricChoice';
   item.append(el('small','',x.diff<=2&&x.syncedLyrics?say('По строкам','Synced'):say('Без меток','Plain text')));menu.append(item)
  }
  help(say('Быстрый поиск отправляет в LRCLIB названия и исполнителей текущего и двух следующих треков.','Quick search sends LRCLIB the titles and artists of the current and next two tracks.'));
  option(say('Быстрый поиск при воспроизведении','Quick search on playback'),auto(),enable);
  action(say('Открыть LRC, TTML или TXT','Import LRC, TTML or TXT'),()=>choose());
  if(record.lines.length)action(say('Добавить перевод из файла','Import translation'),()=>choose(true));
  if(!local)localTools();
  if(previous||record.lines.length)group(say('На этом устройстве','On this device'));
  if(previous)action(say('Отменить последнее изменение','Undo last change'),()=>set(previous));
  if(record.lines.length)action(say('Удалить текст этой записи','Remove lyrics for this recording'),()=>set(empty()));
  if(feedback)help(feedback);
  menu.scrollTop=0
 }
 function artUpdate(){
  if(!dialog.open)return;
  if(!image.hidden&&image.naturalWidth)cover.src=image.src;else cover.removeAttribute('src')
 }
 function seekTo(time){
  if(window.aoiParty?.blocked()||!ready||!isFinite(player.duration))return;
  player.currentTime=Math.max(0,Math.min(player.duration,time));resume()
 }
 seek.oninput=()=>seekTo(player.duration*seek.value/10000);
 function resume(){
  clearTimeout(returnTimer);manual=false;follow.hidden=true;idx=-2;tick()
 }
 layer.onwheel=()=>{
  manual=true;follow.hidden=!timed()||!dialog.open;clearTimeout(returnTimer);
  if(timed())returnTimer=setTimeout(resume,4500)
 };
 function startTap(i){
  if(!dialog.open||!ready||!timed()||task||busy||window.aoiParty?.blocked())return;
  const l=record.lines[i];
  if(!l)return;
  tapping={i,parts:aoiLrc.units(l.text),times:[]};menu.hidden=true;
  seekTo((l.t+record.delay)/1000-1.6);if(player.paused)playNow();controls()
 }
 function tap(){
  const {i,parts,times}=tapping;
  const lines=record.lines.slice(),l=lines[i],next=lines[i+1]?.t??Math.round(player.duration*1000);
  const now=Math.round(player.currentTime*1000-record.delay);
  if(player.paused||now<0||now<=(times.at(-1)??lines[i-1]?.t??-1))return;
  if(now>=next){tapping=null;note(say('Время строки вышло. Попробуй ещё раз.','Line ended. Try again.'));return}
  times.push(now);
  if(parts.length>times.length){controls();return}
  const end=l.end>now&&l.end<=next?l.end:null;
  lines[i]={...l,t:times[0],end,words:parts.map((s,j)=>[times[j],times[j+1]??end,s])};
  tapping=null;set({...record,lines})
 }
 function verse(l){
  const line=el('button','verse');
  line.tabIndex=-1;
  if(l.t!=null){
   line.onclick=()=>seekTo((l.t+record.delay)/1000);
   if(dialog.open){
    line.title=say('Перейти к строке · ПКМ для разметки пробелом','Play line · Right-click to tap words');
    line.oncontextmenu=e=>{e.preventDefault();startTap(record.lines.indexOf(l))}
   }
  }
  if(l.words){
   for(const [, ,s] of l.words){const w=el('span','lyricWord',s);w.dataset.word=s;line.append(w)}
  }else line.append(l.text);
  if(showRoma&&l.roma)line.append(el('small','',l.roma));
  if(l.translation)line.append(el('small','',l.translation));
  return line
 }
 function paint(){
  clipCheck();
  if(!visible())return;
  title.textContent=current?.title||'';artist.textContent=current?.artist||'';
  layer.classList.toggle('freeText',!timed());
  const frag=document.createDocumentFragment();
  for(const l of record.lines)frag.append(verse(l));
  rail.replaceChildren(frag);
  if(!record.lines.length)rail.append(tip);
  layer.scrollTop=0;controls();resume();transport()
 }
 let lastDraw=0;
 function tick(now){
  if(frame){cancelAnimationFrame(frame);frame=0}
  if(!visible()||document.hidden)return;
  if(now!=null&&now-lastDraw<(record.lines[idx]?.words?15:45)&&!player.paused){frame=requestAnimationFrame(tick);return}
  lastDraw=now||0;
  const time=player.currentTime||0,ms=time*1000-record.delay;
  if(dialog.open&&Math.abs(lastTime-time)>.08){
   lastTime=time;
   const length=ready&&isFinite(player.duration)?player.duration:0;
   seek.value=length?time/length*10000:0;bar(seek.id);
   clockNow.textContent=clock(time);duration.textContent=clock(length)
  }
  if(timed()){
   const i=active(record.lines,ms),l=record.lines[i];
   const row=rail.children[i];
   if(i!==idx){
    const was=rail.querySelector('.lit');
    was?.classList.remove('lit','rest');
    row?.classList.add('lit');
    if(!manual){
     const center=row?row.offsetTop+row.offsetHeight/2:rail.children[0].offsetTop-layer.clientHeight*.09;
     layer.scrollTo({top:center-layer.clientHeight/2,behavior:canMove()&&Math.abs(i-idx)===1&&idx>=-1?'smooth':'instant'})
    }
    idx=i
   }
   if(l){
    row.classList.toggle('rest',ms>(l.end??l.t+8500)+400);
    if(l.words){
     for(let j=0;j<l.words.length;j++){
      const [a,b]=l.words[j];
      const remain=ms<a?100:b&&ms<b&&canMove()?Math.round((b-ms)/(b-a)*100):0;
      const word=row.children[j];
      if(word.left!==remain){word.style.setProperty('--left',remain+'%');word.left=remain}
     }
    }
   }
  }
  if(!player.paused&&!player.ended&&(dialog.open||timed()))frame=requestAnimationFrame(tick)
 }
 function transport(){
  if(!visible())return;
  play.innerHTML=ico(player.paused?'play':'pause');lastTime=-1;tick()
 }
 function hide(){
  clearTimeout(timer);
  if(!visible()){
   clearTimeout(returnTimer);if(!auto())cancelSearch();cancelAnimationFrame(frame);frame=0;
   rail.replaceChildren();menu.hidden=true;cover.removeAttribute('src')
  }
 }
 function show(){
  if(!current||document.querySelector('dialog[open]')||document.body.classList.contains('compact'))return;
  menu.hidden=true;sheet.prepend(layer);dialog.showModal();dialog.focus();paint();artUpdate();
  invoke('status').then(p=>packs=p||{}).catch(()=>{});
  if(results.length&&!record.lines.length)openMenu(true);
  load().then(schedule)
 }
 function togglePage(){dialog.open?dialog.close():show()}
 function toggleCinema(){
  const show=cinema.classList.toggle('singing');big.setAttribute('aria-pressed',show);
  if(show){cinema.append(layer);paint();load().then(schedule)}
  else{sheet.prepend(layer);hide()}
 }
 dialog.addEventListener('cancel',e=>{if(tapping){e.preventDefault();tapping=null;controls()}else if(!menu.hidden){e.preventDefault();menu.hidden=true}});
 dialog.addEventListener('close',()=>{tapping=null;hide()});
 dialog.addEventListener('pointerdown',e=>{if(!menu.hidden&&!menu.contains(e.target)&&!settings.contains(e.target)){menu.hidden=true;planWords()}});
 cinema.addEventListener('close',()=>{if(cinema.classList.contains('singing'))toggleCinema()});
 document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||e.target.matches?.('input:not([type=range]),textarea,select,[contenteditable=true]'))return;
  if(e.code==='KeyL'&&!e.repeat){
   e.preventDefault();if(cinema.open)toggleCinema();else togglePage()
  }else if(dialog.open){
   if(e.key==='F11'){e.preventDefault();if(!e.repeat)full.click()}
   if(e.code==='Space'){e.preventDefault();if(!e.repeat)tapping?tap():toggle()}
   if(e.code==='ArrowUp'||e.code==='ArrowDown'){e.preventDefault();move(e.code==='ArrowUp'?-1:1)}
   if(e.code==='ArrowLeft'||e.code==='ArrowRight'){e.preventDefault();seekTo(player.currentTime+(e.code==='ArrowLeft'?-5:5))}
  }
 },true);
 for(const name of ['play','pause','loadedmetadata','seeked'])onMedia(name,transport);
 window.addEventListener('aoi-art',artUpdate);
 window.addEventListener('aoi-track',enterTrack);
 window.addEventListener('aoi-ready',()=>{warm.clear();if(!current)dialog.close()});
 onMedia('play',()=>{if(auto())schedule()});
 function prepared(){
  if(ready&&waitingForAudio?.epoch===epoch&&!record.lines.length&&auto()&&!task&&!busy){
   const data=waitingForAudio.data;waitingForAudio=null;received(data)
  }
 }
 onMedia('loadedmetadata',prepared);
 window.addEventListener('aoi-handoff',prepared);
 window.addEventListener('aoi-depart',depart);
 window.addEventListener('aoi-language',()=>{locale();menu.hidden=true;paint()});
 window.addEventListener('aoi-display',()=>{if(document.body.classList.contains('compact'))dialog.close()});
 window.addEventListener('resize',()=>{if(visible())resume()});
 document.addEventListener('visibilitychange',transport);
 function clipCheck(){
  button.classList.toggle('hasLyrics',!!record.lines.length);
  $('lyricClipOption').hidden=!timed();
  if(!timed())$('clipLyrics').checked=false
 }
 window.addEventListener('aoi-pane',e=>{if(e.detail==='clips')load().then(clipCheck)});
 function clip(start,speed,seconds){
  if(!timed())return null;
  const at=start*1000-record.delay;
  const first=Math.max(0,active(record.lines,at));
  return {at,speed,lines:record.lines.slice(first,active(record.lines,at+seconds*speed*1000)+1)}
 }
 return {progress,clip}
})();

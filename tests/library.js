// Isolated QA only. Covers the interactions shared by the library, stage and mini player.
(async()=>{
 const log=(data,quit=false)=>window.__TAURI__.core.invoke('message',{msg:{type:'qa',data,quit}});
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const wait=async q=>{for(let i=0;i<220;i++){if(q())return;await sleep(50)}throw Error('Timeout '+q)};
 const check=(v,m)=>{if(!v)throw Error(m)};
 const errors=[],saved=new Map();
 addEventListener('error',e=>errors.push(String(e.message)));
 addEventListener('unhandledrejection',e=>errors.push(String(e.reason)));
 let result;
 try{
  check(!localStorage.aoiActive,'QA not isolated');
  decks.forEach(deck=>deck.muted=true);
  await wait(()=>current&&version&&!loading);
  check(localStorage.aoiOpening!=='art','Do not overwrite a custom intro');
  for(const k of ['books','aoiOpening','vinylScene','framing','shape'])saved.set(k,localStorage.getItem(k));
  const songs=rows.filter(t=>t.pics.length&&t.hasAudio&&t.format==='MP3'&&t.seconds>80).slice(0,5);
  const [a,b,c]=songs;
  check(songs.length===5,'Five tracks with covers required');
  store.shape='wide';themeApply();pick(a,true);
  await wait(()=>ready&&player.currentTime>.25&&image.naturalWidth&&!pendingImage&&!$('dimensions').hidden);
  const playing=player;
  let loads=0,pauses=0;
  playing.addEventListener('loadstart',()=>loads++);playing.addEventListener('pause',()=>pauses++);
  $('theme').click();$('launchOpen').click();$('introCover').click();
  await wait(()=>localStorage.aoiOpening==='art'&&!$('introSample').disabled);
  $('introSample').click();await sleep(180);
  check($('introPreview').open&&$('introPreview').classList.contains('illustrated'),'Intro preview');
  $('introPreview').close();$('introOff').click();
  await wait(()=>localStorage.aoiOpening==='off');
  check($('introSample').disabled,'Intro not disabled');
  $('introBrand').click();$('launchSettings').close();$('themes').close();
  await sleep(220);
  $('immerse').click();await wait(()=>$('immersion').open);
  if(!$('immersion').classList.contains('analog'))$('cinemaMode').click();
  await wait(()=>$('cinemaDisc').clientWidth>100&&$('cinemaArt').firstElementChild?.naturalWidth);
  $('cinemaMode').click();$('immersion').close();await sleep(300);
  $('artist').click();
  check(shown.includes(a)&&$('query').value===a.artist,'Artist search');
  fullLibrary(b.title);$('query').focus();
  check(shown[0].search.title===b.search.title,'Top hit');
  const top=shown[0];
  $('query').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',shiftKey:true,bubbles:true,cancelable:true}));
  check(up[0]===top&&current===a,'Enqueue from search');
  fullLibrary('');$('query').blur();
  up=[b,c,...songs.slice(3)];manual=1;queueChanged();
  $('queue').click();await sleep(240);
  check(reorder(true,0,1,b)&&up[0]===c,'Reorder queue');
  $('undoQueue').click();check(up[0]===b&&manual===1,'Undo queue');
  $('clearQueue').click();check(!up.length,'Clear queue');
  $('undoQueue').click();check(up[0]===b&&up.length===4,'Restore queue');
  books=[];$('saveQueue').click();$('listName').value='aoi QA';
  $('createList').requestSubmit();await sleep(140);
  check(books.length===1&&books[0].keys.join()===songs.map(t=>t.key).join(),'Queue to playlist');
  $('lineup').close();await sleep(180);
  $('lists').click();await wait(()=>$('shelfRows').querySelectorAll('.mosaic img').length===4);
  $('shelfRows').querySelector('.shelf button').click();await sleep(220);
  check(reorder(false,0,2,a)&&shown[2]===a&&scope.keys[2]===a.key,'Reorder playlist');
  removeFromShelf(c);check(!shown.includes(c),'Remove from playlist');
  $('undoLibrary').click();check(shown.includes(c),'Undo removal');
  $('title').click();await sleep(140);
  check(!pauses&&!loads&&!playing.paused&&player===playing,'Music interrupted');
  check(!errors.length,'Webview errors '+errors.join());
  result=['library-pass',rows.length,pauses,loads]
 }catch(e){result=['library-failed',String(e),e.stack?.slice(0,155),errors.slice(0,2)]}
 finally{
  for(const [k,v] of saved)v===null?localStorage.removeItem(k):localStorage.setItem(k,v);
  await log(result,true)
 }
})();

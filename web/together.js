'use strict';
window.aoiParty=(()=>{
 const panel=$('friends'),box=$('resonance');
 const badge=glowButton('',()=>aoiMoments.open('friends'),'presence');
 $('tags').prepend(badge);badge.id='resPresence';badge.hidden=true;
 let socket=null,room='',invite='',me=0,host=0,peers=[],latest=null,missing=0,sequence=0,joining=false;
 let broadcastTimer,correctTimer,heartbeat,lastPing=0,latency=0,previous='',roster='',saved=null,deadline;
 const active=()=>!!socket&&socket.readyState===1&&!!me;
 const follower=()=>active()&&me!==host;
 const send=m=>{if(active())socket.send(JSON.stringify(m))};
 const track=t=>t?.hasAudio&&t.setId>0&&t.setId<1e9?{id:t.setId,key:t.syncId}:null;
 const find=ref=>rows.find(t=>t.hasAudio&&t.setId===ref.id&&t.syncId===ref.key)||rows.find(t=>t.hasAudio&&t.setId===ref.id);
 const url=()=>aoiOrigin+'/listen'+(language==='en'?'?lang=en':'')+'#'+room;
 function portrait(member){
  const cell=el('span','peerAvatar',member.name[0]);cell.title=member.name;
  const img=new Image();img.alt='';img.referrerPolicy='no-referrer';img.draggable=false;
  img.onload=()=>cell.replaceChildren(img);img.src='https://a.ppy.sh/'+member.uid;return cell
 }
 function paintBadge(){
  badge.hidden=!active();badge.replaceChildren();
  if(!active())return;
  for(const p of peers.slice(0,3))badge.append(portrait(p));
  badge.append(el('span','',peers.length>3?'+'+(peers.length-3):say('Вместе','Together')));
  badge.setAttribute('aria-label',say('Вместе','Together'))
 }
 function render(){
  if(!box.open||panel.hidden)return;
  panel.replaceChildren();
  const help=text=>panel.append(el('p','resHint',text));
  if(!active()){
   const art=el('div','roomArt');art.setAttribute('aria-hidden','true');
   for(let i=0;i<59;i++){
    const bar=el('i','');bar.style.height=(9+76*Math.abs(Math.sin(i*.68)*Math.sin(i*Math.PI/29)))+'%';art.append(bar)
   }
   const symbol=el('span','');symbol.innerHTML=ico('user')+ico('user');art.append(symbol);
   panel.append(art,el('strong','resHeading',invite?say('Тебя пригласили в комнату','You’re invited to a room'):say('Слушайте одну песню вместе','Listen to a song together')));
   help(say('Ведущий выбирает трек, управляет паузой, позицией и эффектами. Каждый слушает свои файлы и сам настраивает громкость.','The host chooses the song, position, playback and effects. Each listener uses their own files and controls their volume.'));
   help(say('В комнате видны твой ник, аватар и ID osu!. Передаются ID карт и настройки воспроизведения. Войти могут все, у кого есть приглашение.','Room members see your osu! name, avatar and ID. Map IDs and playback settings are shared. Anyone with an invitation can join.'));
   const line=el('div','row');
   const start=glowButton(joining?say('Подключение…','Connecting…'):invite?say('Присоединиться','Join room'):say('Создать комнату','Create room'),()=>join(invite),'mini');
   start.disabled=joining;
   line.append(start,glowButton(joining||invite?say('Отмена','Cancel'):say('Вставить приглашение','Paste invite'),()=>{
    if(joining||invite){invite='';leave()}else aoiMoments.linkField()
   }));
   panel.append(line);return
  }
  const header=el('div','row');
  header.append(el('strong','grow resHeading',say('Вместе','Together')+' · '+peers.length+'/12'),
   glowButton(say('Пригласить','Invite'),()=>copyAoiLink(url()),'mini','share'),
   glowButton(say('Выйти','Leave'),()=>{invite='';leave()}));
  panel.append(header);
  if(missing){
   help(say('У тебя нет этой карты. После импорта aoi догонит ведущего.','This map is missing. Import it to catch up with the host.'));
   panel.append(glowButton(say('Открыть на osu!','Open on osu!')+' #'+missing,()=>openMap({setId:missing}),'plain','external'))
  }else if(!track(current)||!latest&&follower()){
   help(say('Ожидание карты osu! с публичным ID…','Waiting for an osu! map with a public ID…'))
  }else{
   help(follower()?say('Чтобы добавить песню, выбери «В очередь» в её меню.','Choose “Add to queue” in a song’s menu to request it.'):
    say('Ты управляешь воспроизведением. Передать управление можно любому слушателю с этой картой.','You control playback. Pass control to a listener who has the current map.'))
  }
  const people=el('div','peerList');
  for(const p of peers){
   const line=el('div','row peer');
   line.append(portrait(p),el('span','grow el',p.name+(p.uid===me?say(' · ты',' · you'):'')));
   if(p.uid===host)line.append(el('b','',say('Ведущий','Host')));
   else if(p.missing)line.append(el('small','',say('Нет карты','Missing map')));
   else if(me===host)line.append(glowButton(say('Передать управление','Make host'),()=>send({type:'pass',uid:p.uid})));
   people.append(line)
  }
  panel.append(people);
  const next=me===host?up.slice(0,12).map(track).filter(Boolean):latest?.next||[];
  if(next.length){
   panel.append(el('strong','',say('Общая очередь','Shared queue')));
   const list=el('ol','roomQueue');
   for(const ref of next){
    const t=find(ref),row=el('li','el',t?t.artist+' · '+t.title:'');
    if(!t)row.append(glowButton('osu! #'+ref.id,()=>openMap({setId:ref.id}),'plain','external'));
    list.append(row)
   }
   panel.append(list)
  }
 }
 function restoreQueue(){
  if(!saved)return;
  if(saved.root===root){
   const remap=list=>list.map(t=>byKey.get(t.key)).filter(Boolean);
   up=remap(saved.up);order=remap(saved.order);before=remap(saved.before);manual=remap(saved.up.slice(0,saved.manual)).length;
   queueChanged()
  }
  saved=null
 }
 function leave(warn=false){
  const remote=me&&me!==host,ws=socket;
  sequence++;socket=null;me=host=missing=0;room=previous=roster='';peers=[];latest=null;joining=false;
  clearTimeout(broadcastTimer);clearTimeout(correctTimer);clearInterval(heartbeat);clearTimeout(deadline);
  if(ws&&ws.readyState<2)ws.close(1000);
  restoreQueue();
  if(remote&&current){wantPlay=false;player.pause()}
  if(window.aoiSharedSound&&current)selectSound(current);
  document.body.classList.remove('inAudience');paintBadge();render();
  if(warn)notify(say('Нет связи с комнатой. Проверь приглашение и сеть.','Room unavailable. Check your invite and connection.'),true)
 }
 async function join(code){
  if(joining||active())return;
  const n=++sequence;joining=true;render();
  try{
   const pass=window.aoiRoomTicket(code);
   if(!pass){
    joining=false;box.close();$('cloudOpen').click();notify(say('Для комнаты войди через osu!','Sign in with osu! to join a room'));return
   }
   const access=await pass;
   if(sequence!==n)return;
   room=access.room;
   const ws=socket=new WebSocket(aoiOrigin.replace('https:','wss:')+'/v1/listen',['aoi43',access.ticket]);
   ws.onclose=()=>{if(socket===ws)leave(true)};
   ws.onmessage=e=>{if(socket===ws)receive(JSON.parse(e.data))};
   deadline=setTimeout(()=>{if(joining&&socket===ws)leave(true)},15000)
  }catch(e){if(sequence===n){leave();notify(e.message||String(e),true)}}
 }
 function reportMissing(id){
  if(missing===id)return;
  missing=id;send({type:'missing',value:!!id});render();
  if(id){
   aoiMoments.open('friends');notify(say('Нужна карта osu! #','Missing osu! map #')+id)
  }
 }
 function apply(){
  if(!follower()||!latest||loading)return;
  const ref=latest.track;
  const song=current?.hasAudio&&current.setId===ref.id&&current.syncId===ref.key?current:find(ref);
  reportMissing(song?0:ref.id);
  if(!song){wantPlay=false;player.pause();return}
  if(song!==current){pick(song,false,'room');follow(song);return}
  if(!ready||!Number.isFinite(player.duration))return;
  resetLoop();
  if(soundPacket.encode(fx)!==latest.fx)soundPacket.apply(latest.fx);
  const time=latest.at+(latest.playing?((performance.now()-latest.received+latest.transit)/1000)*player.playbackRate:0);
  const pos=Math.max(0,Math.min(player.duration-.04,time));
  if(Math.abs(player.currentTime-pos)>(latest.playing?.32:.05))player.currentTime=pos;
  if(latest.playing&&time<player.duration-.03){if(player.paused)playNow()}
  else{wantPlay=false;player.pause()}
 }
 function broadcast(){
  if(!active()||follower()||loading)return;
  const now=track(current);
  if(!now){send({type:'idle'});render();return}
  if(!ready||!Number.isFinite(player.duration))return;
  const next=up.slice(0,12).map(track).filter(Boolean);
  send({type:'state',track:now,next,at:player.currentTime,playing:!player.paused&&!player.ended,fx:soundPacket.encode(fx)});
  const key=JSON.stringify([now,next]);if(key!==previous){previous=key;render()}
 }
 function changed(){
  if(!active())return;
  if(follower()){
   clearTimeout(correctTimer);correctTimer=setTimeout(apply,85)
  }else{
   clearTimeout(broadcastTimer);broadcastTimer=setTimeout(broadcast,75)
  }
 }
 function receive(m){
  if(m.type==='members'){
   const first=!me,promoted=me&&me!==host&&m.host===me;
   me=m.self;host=m.host;peers=m.members;joining=false;clearTimeout(deadline);
   if(first){
    invite='';lastPing=performance.now();send({type:'ping'});
    heartbeat=setInterval(()=>{
     lastPing=performance.now();send({type:'ping'});broadcast()
    },10000)
   }
   if(follower()&&!saved){
    saved={root,up:up.slice(),order:order.slice(),before:before.slice(),manual};
    wantPlay=false;player.pause()
   }
   if(promoted){
    if(latest&&!missing){
     up=latest.next.map(find).filter(Boolean);manual=up.length;order=[current,...up];queueChanged()
    }
    missing=0;send({type:'missing',value:false});latest=null
   }
   document.body.classList.toggle('inAudience',follower());
   paintBadge();render();changed();return
  }
  if(m.type==='pong'){latency=Math.min(1000,(performance.now()-lastPing)/2);return}
  if(m.type==='state'&&follower()&&soundPacket.decode(m.fx)){
   latest={...m,received:performance.now(),transit:latency*2};
   const key=JSON.stringify([m.track,m.next]);
   apply();
   if(key!==roster){roster=key;render()}
  }
  if(m.type==='idle'&&follower()){latest=null;roster='';wantPlay=false;player.pause();reportMissing(0);render()}
  if(m.type==='add'&&me===host){
   const song=find(m.track);
   if(song)enqueue(song,false);
   else send({type:'unavailable',uid:m.from})
  }
  if(m.type==='unavailable')notify(say('У ведущего нет этой карты','The host does not have this map'),true)
 }
 function request(t){
  if(!track(t))return notify(say('Для комнаты нужен ID карты osu!','A public osu! map ID is required'),true);
  send({type:'add',track:track(t)});notify(say('Запрос отправлен ведущему','Sent to the host'))
 }
 function blocked(){
  if(!follower())return false;
  notify(say('Сейчас управляет ведущий. Песню можно добавить через меню трека.','The host is in control. Use the song menu to request a track.'));return true
 }
 for(const name of ['loadedmetadata','playing','pause','seeked','ended'])onMedia(name,changed);
 for(const name of ['aoi-track','aoi-sound','aoi-ready','aoi-refresh'])window.addEventListener(name,changed);
 window.addEventListener('aoi-pane',render);window.addEventListener('aoi-language',()=>{paintBadge();render()});
 window.addEventListener('aoi-account-out',()=>{if(active()||joining){invite='';leave()}});
 window.addEventListener('pagehide',()=>{if(active())leave()});
 return {get active(){return active()},get following(){return follower()},changed,blocked,request,
  invite(code){if(!socket&&!joining){invite=code;render()}else notify(say('Сначала выйди из комнаты','Leave the current room first'))}}
})();

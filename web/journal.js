'use strict';
// A separate local IndexedDB journal for each profile. Nothing enters cloud sync.
function dayKey(date=new Date()){
 return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')
}
function firstDay(period,now=new Date()){
 const date=new Date(now);
 if(period==='all')return '';
 if(period==='year')return date.getFullYear()+'-01-01';
 date.setDate(date.getDate()-(period==='7'?6:29));return dayKey(date)
}
function playbackMillis(previous,next){
 if(!previous||next.pos<=previous.pos||next.now<=previous.now)return 0;
 const elapsed=next.now-previous.now,media=(next.pos-previous.pos)*1000/previous.rate;
 // Seeking and a sleeping machine must not manufacture listening time.
 if(media>elapsed+450||elapsed>90000)return 0;
 return Math.min(media,elapsed)
}
function createJournal(){
 let database,dirty=[],writing=Promise.resolve(),warned=false;
 function open(){
  if(!database)database=new Promise((resolve,reject)=>{
   const request=indexedDB.open('aoi-listening',1);
   request.onupgradeneeded=()=>request.result.createObjectStore('daily',{keyPath:['owner','day']});
   request.onsuccess=()=>resolve(request.result);
   request.onerror=()=>reject(request.error)
  }).catch(e=>{database=null;throw e});
  return database
 }
 async function transaction(mode,action){
  const db=await open();
  return new Promise((resolve,reject)=>{
   const tx=db.transaction('daily',mode);
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
   action(tx.objectStore('daily'))
  })
 }
 function add(owner,day,t,ms){
  if(!(ms>0)||!t)return;
  const last=dirty.at(-1);
  if(last&&last.owner===owner&&last.day===day&&last.key===t.key)last.ms+=ms;
  else dirty.push({owner,day,key:t.key,title:t.title,artist:t.artist,ms})
 }
 function flush(){
  if(!dirty.length)return writing;
  const batch=dirty;dirty=[];
  writing=writing.then(async()=>{
   try{
    await transaction('readwrite',store=>{
     const days=new Map();
     for(const row of batch){
      const id=JSON.stringify([row.owner,row.day]);
      if(!days.has(id))days.set(id,[]);
      days.get(id).push(row)
     }
     for(const group of days.values()){
      const {owner,day}=group[0],req=store.get([owner,day]);
      req.onsuccess=()=>{
       const record=req.result||{owner,day,songs:new Map()};
       for(const {key,title,artist,ms} of group){
        const old=record.songs.get(key);
        record.songs.set(key,{title,artist,ms:(old?.ms||0)+ms})
       }
       store.put(record)
      }
     }
    });
    warned=false
   }catch{
    dirty=batch.concat(dirty).slice(-200);
    if(!warned){warned=true;notify(tr('Не удалось записать статистику'),true)}
   }
  });
  return writing
 }
 const range=(owner,from='')=>IDBKeyRange.bound([owner,from],[owner,dayKey()]);
 async function summary(owner,period){
  await flush();
  const tracks=new Map(),artists=new Map();
  let total=0,days=0;
  await transaction('readonly',store=>{
   const req=store.openCursor(range(owner,firstDay(period)));
   req.onsuccess=()=>{
    const cursor=req.result;
    if(!cursor)return;
    for(const [key,{title,artist,ms}] of cursor.value.songs){
     if(!(ms>0))continue;
     total+=ms;
     const t=tracks.get(key)||{key,title,artist,ms:0};t.ms+=ms;tracks.set(key,t);
     const name=artist.trim().toLowerCase(),a=artists.get(name)||{artist,ms:0};
     a.ms+=ms;artists.set(name,a)
    }
    days++;cursor.continue()
   }
  });
  const rank=m=>[...m.values()].sort((a,b)=>b.ms-a.ms);
  return {total,days,tracks:rank(tracks),artists:rank(artists)}
 }
 async function erase(owner){
  await flush();
  dirty=dirty.filter(entry=>entry.owner!==owner);
  await transaction('readwrite',store=>store.delete(IDBKeyRange.bound([owner,''],[owner,'\uffff'])))
 }
 return {add,flush,summary,erase}
}

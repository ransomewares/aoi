'use strict';
// A three-way merge keeps changes made offline and respects removals on either device.
globalThis.aoiMerge=(base,local,remote)=>{
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const mergeSet=(a,b,c)=>{
  const old=new Set(a),here=new Set(b),there=new Set(c);
  return [...new Set([...c,...b])].filter(k=>!old.has(k)||(here.has(k)&&there.has(k)))
 };
 if(!remote)return local;
 const empty={likes:[],books:[],theme:'rose',shape:'wide'};
 const prev=base||empty;
 const map=p=>new Map(p.books.map(b=>[b.id,b])),a=map(prev),b=map(local),c=map(remote);
 const books=[];
 for(const id of new Set([...c.keys(),...b.keys()])){
  const old=a.get(id),here=b.get(id),there=c.get(id);
  if(same(old,here)){if(there)books.push(there);continue}
  if(same(old,there)||!there||!here){if(here)books.push(here);continue}
  books.push({id,name:here.name===old?.name?there.name:here.name,keys:mergeSet(old?.keys||[],here.keys,there.keys)})
 }
 const pins=p=>new Map((p.moments||[]).map(m=>[m.id,m]));
 const old=pins(prev),here=pins(local),there=pins(remote),moments=[],starts=new Set();
 for(const id of new Set([...here.keys(),...there.keys()])){
  const m=same(here.get(id),old.get(id))?there.get(id):here.get(id);
  if(!m)continue;
  const first=m.first&&!starts.has(m.key);
  if(first)starts.add(m.key);
  moments.push({...m,first})
 }
 return {likes:mergeSet(prev.likes,local.likes,remote.likes),books,
   ...(local.moments||remote.moments?{moments}:{}),
   theme:!base||local.theme===prev.theme?remote.theme:local.theme,
   shape:!base||local.shape===prev.shape?remote.shape:local.shape}
}

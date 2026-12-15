'use strict';
// A bounded sample of artist buckets keeps each pick independent of library size.
function shuffleTracks(tracks,smart,previous,recent,random=Math.random){
 const pool=tracks.slice();
 for(let i=pool.length-1;i>0;i--){
  const j=Math.floor(random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]
 }
 if(!smart||pool.length<2)return pool;
 const artist=t=>(t?.artist||'').trim().toLowerCase();
 const groups=new Map(),history=new Map(recent.map((k,i)=>[k,i]));
 for(const t of pool){
  const name=artist(t);
  if(!groups.has(name))groups.set(name,{name,songs:[],last:-1000});
  groups.get(name).songs.push(t)
 }
 const buckets=[...groups.values()];
 // Recently heard titles go to the bottom of their artist's stack.
 const age=t=>t.key===previous?.key?-1:history.get(t.key)??1000;
 for(const b of buckets)b.songs.sort((a,b)=>age(a)-age(b));
 const last=groups.get(artist(previous));
 if(last)last.last=-1;
 const result=[];
 while(buckets.length){
  let best=-1,score=-Infinity;
  for(let i=0;i<Math.min(10,buckets.length);i++){
   const j=i+Math.floor(random()*(buckets.length-i));
   [buckets[i],buckets[j]]=[buckets[j],buckets[i]];
   const b=buckets[i],gap=result.length-b.last,t=b.songs.at(-1);
   const cost=gap===1?10:gap<4?1:0;
   const rank=age(t),value=random()+Math.min(.6,b.songs.length*.03)-cost
    -(rank<0?20:rank<20?4:rank<200?1.2:0);
   if(value>score){best=i;score=value}
  }
  const b=buckets[best];b.last=result.length;result.push(b.songs.pop());
  if(!b.songs.length){buckets[best]=buckets.at(-1);buckets.pop()}
 }
 return result
}

'use strict';
// Preserve distinctions in Japanese and Cyrillic. Fold Latin accents and
// apostrophes, so e.g. YUC'e, YUC’e and yuce match the same artist.
const librarySearch=(()=>{
 function clean(value){
  const s=String(value||'');
  if(!/[^\x00-\x7f]/.test(s))return s.toLowerCase().replaceAll("'",'').replace(/[^a-z0-9+#]+/g,' ').trim();
  return s.normalize('NFKD').toLowerCase()
   .replace(/(\p{Script=Latin})\p{Mark}+/gu,'$1').normalize('NFC').replace(/ё/g,'е')
   .replace(/['’‘ʼ]/g,'').replace(/[^\p{Letter}\p{Number}+#]+/gu,' ').trim()
 }
 const en="qwertyuiop[]asdfghjkl;'zxcvbnm,.",ru='йцукенгшщзхъфывапролджэячсмитьбю';
 function layout(text){
  const [from,to]=/[а-яё]/i.test(text)?[ru,en]:[en,ru];
  return Array.from(text.toLowerCase(),c=>{const i=from.indexOf(c);return i===-1?c:to[i]}).join('')
 }
 function index(t){
  const title=clean(t.title),artist=clean(t.artist),full=artist+' '+title;
  t.search={title,artist,full,compact:full.replaceAll(' ',''),set:t.setId>0?String(t.setId):'',
   extra:' '+clean([t.mapper,t.setId>0?t.setId:'',t.alt,t.variant].join(' '))+' '}
 }
 function run(pool,input){
  const raw=input.trim();
  if(!raw)return pool;
  const url=raw.match(/^(?:https?:\/\/)?osu\.ppy\.sh\/(beatmapsets|s|beatmaps|b)\/(\d+)(?:[\/#?].*)?$/i);
  if(url){
   const set=/^(s|beatmapsets)$/i.test(url[1]);
   const id=Number(url[2]),needle=' '+id+' ';
   return pool.filter(t=>set?t.setId===id:t.search?.extra.includes(needle))
  }
  const exact=raw.match(/^#(\d+)$/);
  if(exact)return pool.filter(t=>t.setId===Number(exact[1]));
  function match(q){
   if(!q)return [];
   const words=q.split(' '),single=words.length===1,packed=single&&q.length>2;
   const buckets=Array.from({length:6},()=>[]);
   for(const t of pool){
    const s=t.search;
    if(!s)continue;
    let score;
    if(s.title===q||s.full===q||s.set===q)score=0;
    else if(s.artist===q)score=1;
    else if(s.title.startsWith(q)||s.artist.startsWith(q))score=2;
    else if(s.full.includes(q)||packed&&s.compact.includes(q))score=3;
    else if(single){if(!s.extra.includes(q))continue;score=5}
    else if(words.every(w=>s.full.includes(w)))score=4;
    else if(words.every(w=>s.full.includes(w)||s.extra.includes(w)))score=5;
    else continue;
    buckets[score].push(t)
   }
   return buckets[0].concat(...buckets.slice(1))
  }
  const q=clean(raw);
  if(!q)return pool.filter(t=>(t.title+' '+t.artist).includes(raw));
  const result=match(q);
  if(result.length||raw.length<3)return result;
  const alt=clean(layout(raw));
  return alt!==q?match(alt):[]
 }
 return {index,run,clean}
})();

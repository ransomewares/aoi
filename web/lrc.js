'use strict';
// Integer milliseconds on the source audio clock. Untimed text has t === null.
globalThis.aoiLrc=(()=>{
 const stamp=/\[(\d+:\d{1,2}(?:[.:]\d+)?)\]/g, tag=/<(\d+:\d{1,2}(?:[.:]\d+)?)>/g;
 function ms(s){
  if(!s)return null;
  if(/^\d+(?:\.\d+)?(ms|s)$/.test(s))return Math.round(parseFloat(s)*(s.endsWith('ms')?1:1000));
  if(!/^(?:\d+:){1,2}\d{1,2}(?:\.\d+)?$/.test(s))return null;
  const t=s.split(':').reduce((n,x)=>n*60+Number(x),0);
  return t<=86400?Math.round(t*1000):null
 }
 function active(lines,t){
  let a=0,b=lines.length;
  while(a<b){const m=(a+b)>>1;if(lines[m].t!=null&&lines[m].t<=t)a=m+1;else b=m}
  return a-1
 }
 function finish(rows){
  if(rows.length>1500||rows.some(l=>l.text.length>510))throw Error('size');
  const timed=rows.some(l=>l.t!=null);
  const out=timed?rows.filter(l=>l.t!=null).sort((a,b)=>a.t-b.t):rows;
  for(let i=0;i<out.length;i++){
   const l=out[i],w=l.words;
   if(!w?.length){delete l.words;continue}
   // A final onset is useful even if the source has no release time.
   if(w.some(([a,b],j)=>a==null||(j&&a<=w[j-1][0])||(b!=null&&b<=a))||
      w.map(x=>x[2]).join('').trim()!==l.text){delete l.words;continue}
   l.t=w[0][0];l.end=w.at(-1)[1]??l.end
  }
  return timed?out.sort((a,b)=>a.t-b.t):out
 }
 function xml(raw){
  if(/<!DOCTYPE|<!ENTITY/i.test(raw))throw Error('doctype');
  const doc=new DOMParser().parseFromString(raw,'application/xml');
  if(doc.querySelector('parsererror'))throw Error('xml');
  const lines=[];
  for(const p of doc.getElementsByTagNameNS('*','p')){
   const l={t:ms(p.getAttribute('begin')),end:ms(p.getAttribute('end')),words:[],text:''};
   const add=node=>{
    if(node.nodeType===3){
     const s=node.nodeValue.replace(/\s+/g,' ');
     l.text+=s;
     if(!s.trim()&&l.words.length)l.words.at(-1)[2]+=s;
     return
    }
    if(node.nodeType!==1)return;
    const role=node.getAttribute('ttm:role')||'';
    if(/translation|roman/i.test(role)){l[/roman/i.test(role)?'roma':'translation']=node.textContent.trim();return}
    const t=ms(node.getAttribute('begin'));
    if(t==null){node.childNodes.forEach(add);return}
    const text=node.textContent;l.text+=text;
    if(text.trim())l.words.push([t,ms(node.getAttribute('end')),text])
   };
   p.childNodes.forEach(add);l.text=l.text.trim();
   if(l.text)lines.push(l)
  }
  return finish(lines)
 }
 function parse(raw){
  raw=raw.trim();
  if(raw.length>250000)throw Error('size');
  if(/^<(?:\?xml|(?:[\w.-]+:)?tt\b|!doctype)/i.test(raw))return xml(raw);
  const rows=[],offset=Number(raw.match(/\[offset:\s*([+-]?\d{1,8})\]/i)?.[1]||0);
  const clock=s=>ms(s.replace(/^(\d+:\d+):(\d+)$/,'$1.$2'));
  for(const line of raw.split(/\r?\n/)){
   if(/^\s*\[(?:ar|al|ti|au|by|length|re|ve|offset|tool|id):/i.test(line))continue;
   const times=[...line.matchAll(stamp)].map(m=>clock(m[1])).filter(t=>t!=null);
   const body=line.replace(stamp,'').trim(),text=body.replace(tag,'').trim();
   if(!text)continue;
   const parts=body.split(tag);
   if(!times.length)times.push(parts.length>1?clock(parts[1]):null);
   for(const base of times){
    const shift=base-times[0]+offset,t=base==null?null:Math.max(0,base+offset),words=[];
    const stampAt=i=>i<parts.length&&clock(parts[i])!=null?Math.max(0,clock(parts[i])+shift):null;
    if(parts.length>1){
     for(let i=0;i<parts.length;i+=2){
      if(!parts[i].trim()){if(words.length)words.at(-1)[2]+=parts[i];continue}
      words.push([i?stampAt(i-1):t,stampAt(i+1),parts[i]])
     }
    }
    rows.push({t,text,words});
    if(rows.length>1500)throw Error('size')
   }
  }
  return finish(rows)
 }
 function link(lines,extra){
  const timed=lines[0]?.t!=null&&extra[0]?.t!=null;
  if(!timed&&lines.length!==extra.length)return null;
  let count=0;
  const result=lines.map((l,i)=>{
   let m=extra[i];
   if(timed){
    const j=active(extra,l.t);
    m=[extra[j],extra[j+1]].find(v=>v&&Math.abs(v.t-l.t)<=450)
   }
   if(!m)return l;
   count++;return {...l,translation:m.text}
  });
  return count?result:null
 }
 function units(text){
  const starts=[];
  for(const s of new Intl.Segmenter('ja',{granularity:'word'}).segment(text)){
   if(s.isWordLike)starts.push(s.index)
  }
  if(!starts.length)return [text];
  starts[0]=0;
  return starts.map((a,i)=>text.slice(a,starts[i+1]))
 }
 return {parse,active,link,ms,units}
})();

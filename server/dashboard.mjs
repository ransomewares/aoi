// Static source for a nonced inline script. Never interpolate database fields into HTML.
export const dashboard=String.raw`function(){
 'use strict';
 const $=id=>document.getElementById(id);
 const int=n=>Number(n).toLocaleString('ru-RU');
 const date=d=>new Date(d*86400000).toLocaleDateString('ru-RU',{timeZone:'UTC',day:'numeric',month:'short'});
 const put=(key,text)=>$(key).textContent=text;
 const el=(name,cls,value)=>{const a=document.createElement(name);if(cls)a.className=cls;if(value!=null)a.textContent=value;return a};
 let data,count=7,busy=false,timer,updated=0,selected=-1;
 const plot=$('plot');
 function chart(){
  if(!data)return;
  const rows=data.days.slice(-count),w=plot.clientWidth,h=plot.clientHeight;
  put('newTotal',int(rows.reduce((n,r)=>n+r.fresh,0)));
  put('average',int(Math.round(rows.reduce((n,r)=>n+r.listeners,0)/count*10)/10));
  put('peak',int(Math.max(...rows.map(d=>d.active))));
  if(!w||!h)return;
  const peak=Math.max(4,...rows.map(x=>x.active));
  const top=Math.ceil(peak/4)*4;
  const x=i=>36+(w-60)*(i/(count-1)),y=v=>13+(h-46)*(1-v/top);
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  function add(tag,attrs,content,parent=svg){
   const item=document.createElementNS(svg.namespaceURI,tag);
   Object.entries(attrs).forEach(([k,v])=>item.setAttribute(k,v));
   if(content)item.textContent=content;parent.append(item);return item
  }
  const fill=add('linearGradient',{id:'fade',x2:0,y2:1},null,add('defs',{}));
  add('stop',{offset:'0%','stop-color':'#ff92b7','stop-opacity':.26},null,fill);
  add('stop',{offset:'100%','stop-color':'#ff92b7','stop-opacity':0},null,fill);
  const label={fill:'#aca7bc','font-size':11,'text-anchor':'middle'};
  for(let i=0;i<5;i++){
   const v=i*top/4;
   add('path',{d:'M34 '+y(v)+'H'+(w-18),stroke:'#ffffff15','stroke-dasharray':'3 5'});
   add('text',{...label,x:13,y:y(v)+4},int(v));
  }
  const ticks=Math.min(count-1,Math.max(3,Math.floor(w/80)));
  for(let i=0;i<=ticks;i++){
   const j=Math.round(i*(count-1)/ticks);
   add('text',{...label,x:x(j),y:h-6},date(rows[j].day))
  }
  const colors=['#ffa4c3','#b398ff'];
  for(const [k,key] of ['active','listeners'].entries()){
   let path='M'+x(0)+' '+y(rows[0][key]);
   for(let i=1;i<count;i++){
    const mid=(x(i-1)+x(i))/2;
    path+='C'+mid+' '+y(rows[i-1][key])+' '+mid+' '+y(rows[i][key])+' '+x(i)+' '+y(rows[i][key])
   }
   if(!k)add('path',{d:path+'V'+y(0)+'H'+x(0)+'Z',fill:'url(#fade)'});
   add('path',{d:path,stroke:colors[k],'stroke-width':k?2:3,fill:'none','stroke-dasharray':k?'4 4':'none'});
   rows.forEach((v,i)=>{if(count===7||i===count-1)add('circle',{cx:x(i),cy:y(v[key]),r:k?2.8:4.7,fill:colors[k],stroke:'#251e2f','stroke-width':1.4})})
  }
  const cursor=add('path',{stroke:'#ffffff66','stroke-dasharray':'3 4'});
  const tip=el('div');tip.id='tip';tip.hidden=true;tip.setAttribute('role','status');
  plot.replaceChildren(svg,tip);
  function show(i){
   selected=Math.max(0,Math.min(count-1,i));const day=rows[selected];
   tip.textContent=date(day.day)+'\nАктивны · '+int(day.active)+'\nСлушали · '+int(day.listeners)+'\nНовые · '+int(day.fresh)+'\nМузыка · '+int(Math.round(day.seconds/60))+' мин';
   tip.hidden=false;
   tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth,x(selected)+(x(selected)>w/2?-tip.offsetWidth-9:9)))+'px';
   cursor.setAttribute('d','M'+x(selected)+' 8V'+y(0))
  }
  plot.onpointermove=e=>show(Math.round((e.clientX-plot.getBoundingClientRect().left-36)/(w-60)*(count-1)));
  plot.onpointerdown=plot.onpointermove;
  plot.onpointerleave=plot.onblur=()=>{selected=-1;tip.hidden=true;cursor.removeAttribute('d')};
  plot.onkeydown=e=>{
   if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();show(selected<0?count-1:selected+(e.key==='ArrowRight'?1:-1))}
  };
  if(selected>=0)show(selected);
  if(!rows.some(d=>d.active))plot.append(el('div','empty','За этот период ещё нет отчётов'))
 }
 function render(d){
  data=d;
  for(const key of ['dau','mau','wau','listeners'])put(key,int(d[key]));
  put('fresh',int(d.days.at(-1).fresh));
  put('duration',d.seconds<3600?int(Math.floor(d.seconds/60))+' мин':int(Math.floor(d.seconds/3600))+' ч '+Math.floor(d.seconds%3600/60)+' мин');
  const list=$('versions');list.replaceChildren();
  for(const v of d.versions){
   const line=el('div','version'),bar=el('div','bar'),track=el('i');
   track.style.width=(100*v.n/d.mau)+'%';bar.append(track);
   line.append(el('span',null,'v'+v.version),bar,el('b',null,int(v.n)));list.append(line)
  }
  if(!d.versions.length)list.append(el('p',null,'Пока нет данных'));
  const r=d.retention,p=r.eligible?Math.round(100*r.returned/r.eligible)+'%':'—';
  $('ratio').parentElement.style.setProperty('--pct',r.eligible?p:'0%');put('ratio',p);
  put('retention',r.eligible?int(r.returned)+' из '+int(r.eligible):'Пока рано считать');
  chart()
 }
 async function load(){
  clearTimeout(timer);
  if(document.hidden||busy)return;
  busy=true;
  const live=!!data&&Date.now()-updated<180000;
  try{
   const res=await fetch('/admin/data'+(live?'?live=1':''),{headers:{'X-Aoi-Dashboard':'1'},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
   if(res.status===401||res.status===403){location.replace('/admin');return}
   if(!res.ok)throw Error();
   const d=await res.json();
   if(!live){render(d);updated=Date.now()}
   put('online',int(d.online));put('playing',int(d.playing));
   put('stamp','Сводка за 30 дней  ·  '+new Date(data.now*1000).toLocaleString('ru-RU',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'})+' UTC');
   put('status','На связи  ·  '+new Date(d.now*1000).toLocaleTimeString('ru-RU',{timeZone:'UTC'})+' UTC');
   $('status').parentElement.classList.remove('error')
  }catch{put('status','Нет связи · повтор через минуту');$('status').parentElement.classList.add('error')}
  finally{busy=false;if(!document.hidden)timer=setTimeout(load,60000)}
 }
 document.querySelectorAll('[data-days]').forEach(button=>button.onclick=()=>{
  count=Number(button.dataset.days);selected=-1;
  document.querySelectorAll('[data-days]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));chart()
 });
 new ResizeObserver(chart).observe(plot);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)updated=0;load()});
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
 window.addEventListener('pagehide',()=>{document.body.hidden=true});
 load()
}`

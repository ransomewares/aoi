'use strict';
(()=>{
 const panel=$('immersion'),sky=$('sky'),toggle=$('liveScene'),root=document.documentElement;
 const c=sky.getContext('2d'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const tau=Math.PI*2;
 const particles=Array.from({length:42},(_,i)=>({x:(i*.618034)%1,y:(i*.38787)%1,r:1+(i*31%11)/5,k:(i*17%19)/19}));
 let frame=0,last=0,elapsed=0,pulse=0,theme='',tints=[],previous=[],changed=0,soft=false;
 toggle.checked=read('liveScene',true);
 toggle.onchange=()=>{write('liveScene',toggle.checked);reset()};
 function palette(){
  previous=tints;
  const tint=getComputedStyle(root).getPropertyValue('--pink').trim();
  tints=[theme==='winter'?'#ffcd89':tint,pigments?.two||'#869bff',pigments?.one||tint];
  changed=performance.now()
 }
 function paint(x,y,r,color,strength){
  if(strength<.001)return;
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'transparent');
  c.globalAlpha=strength;c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
 }
 function render(now){
  frame=0;
  if(!panel.open||document.hidden||!panel.classList.contains('live'))return;
  const gap=now-last;
  if(gap>=(soft?65:32)||!last){
   elapsed+=Math.min(90,gap)/1000;last=now;
   const t=elapsed,w=sky.width,h=sky.height;
   let bass=0;
   if(graph&&!player.paused){
    graph.analyser.getByteFrequencyData(graph.data);
    for(let i=2;i<8;i++)bass+=graph.data[i]/1530
   }
   pulse+=(bass-pulse)*(bass>pulse?.28:.12);
   c.clearRect(0,0,w,h);
   const ratio=Math.min(1,Math.max(0,(now-changed)/1150));
   for(const [colors,mix] of [[previous,1-ratio],[tints,previous.length?ratio:1]]){
    if(!colors.length||!mix)continue;
    paint(w*(.17+.1*Math.sin(t*.38)),h*.29,w*.42,colors[0],mix*(.12+pulse**3*.25));
    paint(w*(.79+.1*Math.cos(t*.32)),h*.63,w*.38,colors[1],mix*(.1+pulse**3*.18));
    if(theme==='iris'||theme==='auto')paint(w*.53,h*(.04+Math.sin(t*.21)*.17),w*.58,colors[2],mix*.22)
   }
   if(theme==='sea'){
    c.strokeStyle='#92eee5';c.lineWidth=1.3;
    for(let j=0;j<7;j++){
     c.globalAlpha=.07+j*.008;c.beginPath();
     for(let i=0;i<=w;i+=5)c.lineTo(i,h*(.32+.035*j+.12*Math.sin(i*.009+t*.56+j*.25)+.07*Math.cos(i*.012-t*.42+j*.1)));
     c.stroke()
    }
   }else if(!['auto','iris'].includes(theme)){
    for(const p of particles){
     const down=['winter','rose'].includes(theme),x=w*p.x+Math.sin(t*.52+p.y*33)*12,y=h*((p.y+(down?1:-1)*t*(.018+p.k*.034)+1000)%1);
     c.save();c.translate(x,y);c.rotate(p.x*tau+t*(p.k-.42));c.globalAlpha=.16+p.k*.44;
     c.fillStyle=theme==='rose'?'#ffd4e6':theme==='miku'?'#73fff1':theme==='teto'?'#ff6a80':'#fff';
     c.beginPath();
     if(theme==='teto'){c.moveTo(0,-p.r*1.6);c.lineTo(p.r*1.6,p.r);c.lineTo(-p.r*1.6,p.r)}
     else if(theme==='rose'){c.scale(p.r,p.r);c.moveTo(0,2);c.bezierCurveTo(-1.6,0,-1.2,-2,0,-1);c.bezierCurveTo(1,-2,1.8,0,0,2)}
     else if(theme==='miku'&&p.k>.68){c.font='12px Segoe UI Symbol';c.fillText('♪',0,0)}
     else c.arc(0,0,p.r*(theme==='snow'?.36:.68),0,tau);
     c.fill();c.restore()
    }
   }
   c.globalAlpha=1
  }
  if(!player.paused)frame=requestAnimationFrame(render)
 }
 function reset(){
  cancelAnimationFrame(frame);frame=0;last=0;
  theme=root.dataset.theme||'rose';soft=root.classList.contains('software');
  const live=panel.open&&toggle.checked&&theme!=='coal'&&!reduce.matches&&canMove();
  panel.classList.toggle('live',live);sky.hidden=!live;
  if(!live){if(!panel.open)sky.width=1;return}
  sky.width=Math.min(soft?480:900,innerWidth);sky.height=Math.round(sky.width*innerHeight/innerWidth);
  palette();frame=requestAnimationFrame(render)
 }
 panel.addEventListener('pointermove',e=>{
  if(!panel.classList.contains('live')||soft||player.paused)return;
  const x=e.clientX/innerWidth-.5,y=e.clientY/innerHeight-.5,style=$('turntable').style;
  style.setProperty('--mx',x*-.014*innerWidth+'px');style.setProperty('--my',y*-.014*innerHeight+'px');
  style.setProperty('--ry',x*6+'deg');style.setProperty('--rx',-y*5+'deg')
 });
 new MutationObserver(reset).observe(panel,{attributes:true,attributeFilter:['open']});
 new MutationObserver(()=>{if(panel.open)reset()}).observe(root,{attributes:true,attributeFilter:['data-theme','class']});
 window.addEventListener('aoi-art',()=>{if(panel.open)palette()});
 window.addEventListener('resize',()=>{if(panel.open)reset()});
 document.addEventListener('visibilitychange',reset);reduce.addEventListener('change',reset);
 onMedia('play',()=>{if(panel.open&&!frame)reset()})
})();

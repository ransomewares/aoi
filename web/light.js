'use strict';
// A 32x24 sample is already decoded for the sleeve. Group pixels by hue and
// give more weight to saturated areas than to individual highlights.
let pigments=null;
function lightPalette(data,fallback){
 const groups=Array.from({length:24},()=>({energy:0,hue:0}));
 for(let i=0;i<data.length;i+=4){
  const r=data[i]/255,g=data[i+1]/255,b=data[i+2]/255;
  const max=Math.max(r,g,b),min=Math.min(r,g,b),delta=max-min;
  if(data[i+3]<120||delta<.055||max<.13)continue;
  const h=((max===r?(g-b)/delta:max===g?2+(b-r)/delta:4+(r-g)/delta)*60+360)%360;
  const group=groups[Math.floor(h/15)],weight=delta*delta*(.32+.68*max);
  group.energy+=weight;group.hue+=h*weight
 }
 groups.sort((a,b)=>b.energy-a.energy);
 if(groups[0].energy<.14){pigments=null;return fallback}
 const first=groups[0].hue/groups[0].energy;
 const contrast=groups.find(g=>{
  const diff=Math.abs(g.hue/g.energy-first);
  return g.energy>groups[0].energy*.22&&diff>53&&diff<307
 });
 const second=contrast?contrast.hue/contrast.energy:first+(first>280||first<55?-69:58);
 const hsl=(h,s,l)=>'hsl('+Math.round(h)+' '+s+'% '+l+'%)';
 pigments={one:hsl(first,82,63),two:hsl(second,79,66),edge:hsl(second,90,81)};
 return hsl(first,92,77)
}
function lightRoom(tint,accent){
 const room=$('roomLight'),next=room.querySelector(':not(.lit)'),panel=$('immersion'),right=$('right');
 if(tint){
  const {one,two,edge}=pigments||{one:tint,two:accent,edge:accent};
  next.style.backgroundImage='radial-gradient(ellipse 52% 82% at 73% 10%,'+one+',transparent 87%),radial-gradient(ellipse 54% 76% at 8% -7%,'+two+',transparent 88%),radial-gradient(ellipse 46% 66% at 90% 115%,'+two+',transparent)';
  panel.style.setProperty('--wax',one);panel.style.setProperty('--sleeveTint',two);
  right.style.setProperty('--aurora',one);right.style.setProperty('--afterglow',two);
  right.style.setProperty('--gloss',edge)
 }else{
  pigments=null;
  for(const name of ['--wax','--sleeveTint'])panel.style.removeProperty(name);
  for(const name of ['--aurora','--afterglow','--gloss'])right.style.removeProperty(name)
 }
 for(const layer of room.children)layer.classList.toggle('lit',!!tint&&layer===next)
}
function waveTint(shape,ctx,style,width){
 const home=style.getPropertyValue('--pink').trim();
 if(!$('ambient').checked||document.documentElement.classList.contains('light')||!pigments)return home;
 const key=home+pigments.edge;
 if(shape.tintKey!==key){
  const g=ctx.createLinearGradient(0,0,width,0);
  g.addColorStop(0,home);g.addColorStop(.58,pigments.edge);g.addColorStop(1,home);
  shape.tintKey=key;shape.tint=g
 }
 return shape.tint
}
// The contours share one vector mesh with the launch screen.
(()=>{
 const light=$('loader').querySelector('.ribbons').cloneNode(true);
 light.setAttribute('aria-hidden','true');light.classList.add('contours');$('haze').append(light);
 // A glint appears for a moment when playback begins.
 const mark=$('loader').querySelector('.signature .spark').cloneNode(true);
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','154 0 34 34');svg.setAttribute('aria-hidden','true');
 svg.classList.add('gleam');svg.append(mark);
 $('play').after(svg)
})();

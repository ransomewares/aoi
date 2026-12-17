'use strict';
// Same scene for the small preview and the encoder. All coordinates in output pixels.
function clipScene(canvas,art,settings){
 const {width:w,height:h,title,artist,style,color,tag,brand,seconds,lyric}=settings;
 const c=canvas.getContext('2d',{alpha:false}),unit=Math.min(w,h),tall=h>=w,square=h===w,wide=w/h>2;
 const vinyl=style==='Vinyl',film=style==='Cinema',glass=style==='Glass',minimal=style==='Minimal';
 const side=square?w*.46:tall?w*(vinyl?.62:.7):unit*(wide?.59:.54),left=tall?w*.1:w*.075;
 const sy=square?h*.083:tall?h*.17:(h-side)*.46, sx=tall?(w-side*(vinyl?1.39:1))/2:left;
 const txtX=film||minimal?left:tall?left:sx+side*(vinyl?1.54:1.16);
 const txtY=film?h*.65:minimal?h*.52:tall?sy+side+h*.09:h*.43;
 const txtW=w-left-txtX,sz=Math.min(unit*.077,txtW*.121);
 function crop(ctx,x,y,width,height,zoom=1){
  if(!art){ctx.fillStyle=color;ctx.fillRect(x,y,width,height);return}
  const fit=Math.max(width/art.width,height/art.height)*zoom,sw=width/fit,sh=height/fit;
  ctx.drawImage(art.source||art,(art.width-sw)*.5,(art.height-sh)*.43,sw,sh,x,y,width,height)
 }
 function rounded(x,y,width,height,r,fill){
  c.beginPath();c.roundRect(x,y,width,height,r);if(fill){c.fillStyle=fill;c.fill()}
 }
 function glow(x,y,r,alpha){
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'transparent');
  c.globalAlpha=alpha;c.fillStyle=g;c.fillRect(0,0,w,h);c.globalAlpha=1
 }
 function letter(text,x,y,size,weight,ink,width){
  const font=n=>weight+' '+n+'px "Segoe UI",sans-serif';
  c.font=font(size);const scale=Math.min(1,width/c.measureText(text).width);
  c.font=font(size*Math.max(.62,scale));
  if(scale<.62){
   const parts=Array.from(text).slice(0,95);
   while(parts.length>1&&c.measureText(parts.join('')+'…').width>width)parts.pop();
   text=parts.join('')+'…'
  }
  c.fillStyle=ink;c.fillText(text,x,y,width)
 }
 const shade=c.createLinearGradient(0,0,0,h);
 shade.addColorStop(0,'#09081540');shade.addColorStop(.29,'#09081516');shade.addColorStop(.9,'#0e0a17ef');shade.addColorStop(1,'#0a0913');
 // Cache defocused cover and vinyl grooves once per render.
 const back=new OffscreenCanvas(192,Math.round(192*h/w)),b=back.getContext('2d');
 b.filter='blur(8px) brightness(50%)';crop(b,0,0,back.width,back.height,1.52);
 let disc;
 if(vinyl){
  disc=new OffscreenCanvas(640,640);const d=disc.getContext('2d');
  d.translate(320,320);d.beginPath();d.arc(0,0,316,0,Math.PI*2);d.fillStyle='#111119';d.fill();
  for(let i=122;i<317;i+=3){d.beginPath();d.arc(0,0,i,0,Math.PI*2);d.strokeStyle=i%13===0?'#aaaabb70':'#f0eef52a';d.stroke()}
  const g=d.createConicGradient(0,0,0);
  for(const [k,v] of [[0,'transparent'],[.11,'#e1e2ff4d'],[.20,'transparent'],[.48,'transparent'],[.63,'#fff5'],[.73,'transparent'],[1,'transparent']])g.addColorStop(k,v);
  d.beginPath();d.arc(0,0,316,0,Math.PI*2);d.fillStyle=g;d.fill()
 }
 return (s,energy,bins)=>{
  const fraction=s/seconds,swirl=Math.sin(s*.42),down=.5-.5*Math.cos(Math.PI*Math.min(1,s*1.6));
  c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);c.fillStyle='#10101b';c.fillRect(0,0,w,h);
  if(film){crop(c,0,0,w,h,1.02+fraction*.12+energy*.007);c.fillStyle=shade;c.fillRect(0,0,w,h)}
  else{
   c.globalAlpha=minimal?.29:glass?.98:.6;c.drawImage(back,0,0,w,h);c.globalAlpha=1;
   glow(w*(.18+.16*swirl),h*.24,w*.62,.11+energy*.16);
   glow(w*.85,h*.88,w*.38,.10)
  }
  c.save();c.translate(0,(1-down)*unit*.022);c.globalAlpha=.72+.28*down;
  if(glass){
   const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#ffffff28');g.addColorStop(.6,'#ffffff10');g.addColorStop(1,'#ffffff20');
   rounded(left*.58,sy-unit*.056,w-left*1.16,(tall?txtY+sz*1.95:sy+side)-sy+unit*.112,unit*.044,g);
   c.strokeStyle='#ffffff47';c.lineWidth=1.5;c.stroke()
  }
  if(vinyl){
   c.save();c.translate(sx+side*(.81+.08*down+.012*energy),sy+side*.5);
   c.drawImage(disc,-side*.5,-side*.5,side,side);
   c.rotate(s*1.25);
   c.save();c.beginPath();c.arc(0,0,side*.18,0,Math.PI*2);c.clip();crop(c,-side*.18,-side*.18,side*.36,side*.36);c.restore();
   c.strokeStyle=color;c.lineWidth=2;c.beginPath();c.arc(0,0,side*.18,0,Math.PI*2);c.stroke();
   c.fillStyle='#13131e';c.beginPath();c.arc(0,0,side*.021,0,Math.PI*2);c.fill();c.restore()
  }
  if(glass||vinyl){
   c.save();rounded(sx,sy,side,side,side*(glass?.055:.014));c.clip();crop(c,sx,sy,side,side,1+.03*fraction+.005*energy);c.restore()
  }
  if(minimal){
   const mx=left+unit*.1,my=txtY-unit*.29,r=unit*.1;
   c.save();c.beginPath();c.arc(mx,my,r,0,Math.PI*2);c.clip();crop(c,mx-r,my-r,r*2,r*2);c.restore();
   c.strokeStyle=color;c.lineWidth=unit*.005;c.beginPath();c.arc(mx,my,r*(1.09+energy*.15),-Math.PI/2,Math.PI*(2*fraction-.5));c.stroke()
  }
  letter(tag,txtX,txtY-sz*1.1,sz*.37,650,film?'#ffebfa':color,txtW);
  letter(title,txtX,txtY,sz,750,'white',txtW);
  letter(artist,txtX,txtY+sz*.83,sz*.53,500,'#ffffffc0',txtW);
  c.restore();
  const baseline=square?h*.833:tall?h*.82:film?h*.835:minimal?h*.74:txtY+sz*1.92;
  const count=64,step=txtW/count;
  for(let i=0;i<count;i++){
   const height=unit*(.005+(.035+energy*.05)*bins[i]);
   rounded(txtX+i*step,baseline-height/2,step*.53,height,step*.265,i/count<=fraction?color:'#ffffff55')
  }
  if(lyric){
   const now=lyric.at+s*lyric.speed*1000,line=lyric.lines.findLast(l=>l.t<=now);
   if(line&&now<(line.end??line.t+8500)+400){
    c.save();c.font='700 '+unit*.043+'px "Segoe UI", sans-serif';c.textBaseline='middle';
    const available=w*(brand?.65:.86),width=c.measureText(line.text).width;
    const ratio=Math.min(1,available/Math.max(1,width));
    c.translate(brand?w-left-width*ratio:(w-width*ratio)/2,h-unit*.072);c.scale(ratio,1);
    c.shadowBlur=6;c.shadowColor='#080812';c.fillStyle='white';c.fillText(line.text,0,0);
    if(line.words){
     let edge=0;
     for(const [a,b,text] of line.words){
      if(now<a)break;
      edge+=c.measureText(text).width*(b?Math.min(1,(now-a)/(b-a)):1)
     }
     c.beginPath();c.rect(0,-unit*.05,edge,unit*.1);c.clip();c.fillStyle=color;c.fillText(line.text,0,0)
    }
    c.restore()
   }
  }
  if(brand)letter('made with aoi',left,h-unit*.062,unit*.026,600,'#ffffffa8',w*.45)
 }
}

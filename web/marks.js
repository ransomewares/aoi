'use strict';
// Small, hand-drawn marks. Keep the same transparent artwork on both backgrounds.
const portraits=new Set(['winter','miku','teto']);
const markShapes={
 rose:'<g fill="currentColor">'+[0,72,144,216,288].map(deg=>
  '<path transform="rotate('+deg+' 20 20)" d="M20 17C15 15 11 8 15 3L20 6 25 3C29 8 25 15 20 17"/>').join('')+'<circle cx="20" cy="20" r="2.6"/></g>',
 iris:'<path fill="currentColor" d="M18 2C21 14 22 17 34 21 22 24 20 27 18 39 15 27 13 24 2 21 14 17 15 14 18 2Z"/><path fill="#f3d9ff" d="m31 1 2.2 6.8L40 10l-6.8 2.2L31 19l-2.2-6.8L22 10l6.8-2.2Z"/>',
 sea:'<path fill="currentColor" d="M2 23C10 22 10 5 24 5q11 0 14 11C24 7 28 31 12 28Q5 27 2 23Zm1 5q10 8 21-1 8-7 14-1C34 39 11 40 3 28Z"/>',
 coal:'<path fill="currentColor" d="M25 2A18 18 0 1 0 38 26 15.6 15.6 0 0 1 25 2"/><path fill="currentColor" d="m30 7 1.8 5.2L37 14l-5.2 1.8L30 21l-1.8-5.2L23 14l5.2-1.8Z"/>',
 snow:'<circle cx="20" cy="20" r="10" fill="currentColor"/><path d="M20 2v3m0 30v3M2 20h3m30 0h3M7 7l2 2m22 22 2 2M7 33l2-2M31 9l2-2" stroke="currentColor" stroke-width="3.7" stroke-linecap="round"/>',
 auto:'<circle cx="20" cy="20" r="13" stroke="currentColor" stroke-width="9"/><circle cx="20" cy="20" r="3" fill="currentColor"/><path d="M8 20a12 12 0 0 1 12-12M32 20a12 12 0 0 1-12 12" stroke="var(--base)" opacity=".7" stroke-width="2.8" stroke-linecap="round"/>'
};
function themeIcon(key){
 const node=el('span','emblem');
 node.setAttribute('aria-hidden','true');
 if(portraits.has(key)){
  const img=new Image();img.draggable=false;img.alt='';img.src='marks/'+key+'.svg';node.append(img);
 }else{
  node.innerHTML='<svg viewBox="0 0 40 40" fill="none">'+(markShapes[key]||markShapes.rose)+'</svg>'
 }
 return node
}
function onBrand(){
 document.querySelector('header .brandMark').onclick=()=>$('themes').showModal()
}

'use strict';
const desktop=window.__TAURI__.window.getCurrentWindow();
on('winMin',()=>desktop.minimize());
on('winMax',()=>desktop.toggleMaximize());
on('winClose',()=>{saveSession();desktop.close()});
async function updateFrame(){
 const full=await desktop.isMaximized();
 document.body.classList.toggle('maximized',full);
 $('winMax').title=full?'Восстановить':'Развернуть';
 $('winMax').setAttribute('aria-label',$('winMax').title)
}
window.addEventListener('resize',updateFrame);updateFrame();
document.addEventListener('contextmenu',e=>{if(!e.target.closest('input,textarea'))e.preventDefault()});
document.addEventListener('keydown',e=>{if(e.ctrlKey&&['+','=','-','0'].includes(e.key))e.preventDefault()});
document.addEventListener('wheel',e=>{if(e.ctrlKey)e.preventDefault()},{passive:false});
function motion(target,frames,duration){
 if(!target||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 target.getAnimations().filter(a=>a.id==='aoi-motion').forEach(a=>a.cancel());
 target.animate(frames,{id:'aoi-motion',duration,easing:'cubic-bezier(.2,.8,.25,1)'})
}

'use strict';
// A single motion preference covers CSS and Web Animations.
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const motionSetting=$('animateUI');
function applyMotion(){
 const enabled=read('animations',true)&&!reduced.matches;
 motionSetting.checked=enabled;motionSetting.disabled=reduced.matches;
 document.documentElement.classList.toggle('still',!enabled);
 window.dispatchEvent(new Event('aoi-display'));
 if(!enabled){
  for(const a of document.getAnimations())if(a.id==='aoi-motion'||a.id==='aoi-fade')a.cancel()
 }
}
motionSetting.onchange=()=>{write('animations',motionSetting.checked);applyMotion()};
reduced.addEventListener('change',applyMotion);applyMotion();

// Keep this machine-specific preference out of the synced profile.
const accelerator=$('hardware');
async function setHardware(enabled=null){
 accelerator.disabled=true;
 try{
  accelerator.checked=await window.__TAURI__.core.invoke('hardware',{enabled});
  if(enabled===null)document.documentElement.classList.toggle('software',!accelerator.checked);
  accelerator.disabled=false
 }catch{
  if(enabled===null)return;
  accelerator.checked=!enabled;accelerator.disabled=false;
  notify(tr('Не удалось сохранить настройку графики.'),true)
 }
}
accelerator.onchange=()=>setHardware(accelerator.checked);
setHardware();

function revealArt(old,next){
 const box=$('artBox');
 for(const item of box.querySelectorAll('.leaving'))if(item!==old)item.remove();
 motions.get(old)?.cancel();
 const duration=Math.max(360,artFadeUntil-performance.now());
 const fade=motion(next,[{opacity:0},{opacity:1}],duration);
 if(!fade||!old.naturalWidth||old.hidden){old.remove();return}
 // Transparent edges and letterboxing need the previous image to fade out too.
 if(['wide','fit'].includes(document.documentElement.dataset.shape)){
  const leave=motion(old,[{opacity:1},{opacity:0}],duration);
  leave.oncancel=leave.onfinish=()=>old.remove()
 }else fade.oncancel=fade.onfinish=()=>old.remove()
}
function ambientArt(data,color){
 const haze=$('haze');
 // Use three color samples instead of keeping a full-window blur surface on the GPU.
 const fresh=haze.querySelector('.bloom:not(.lit)')||haze.appendChild(el('div','bloom'));
 function tint(x,y){
  const c=[0,0,0];
  for(let i=0;i<8;i++)for(let j=0;j<8;j++){
   const base=((y+i)*32+x+j)*4;
   for(let k=0;k<3;k++)c[k]+=data[base+k]
  }
  return 'rgb('+c.map(v=>Math.round(v/64)).join(' ')+')'
 }
 fresh.style.backgroundImage=data?'radial-gradient(ellipse at 18% 14%, '+tint(2,3)+', transparent 64%),radial-gradient(ellipse at 80% 34%, '+tint(21,8)+', transparent 70%),linear-gradient(164deg,'+tint(12,13)+', transparent 85%)':'none';
 fresh.style.setProperty('--tone',color||'transparent');
 paintRoom(data&&tint(2,4),color);
 for(const layer of haze.children)layer.classList.toggle('lit',fresh===layer&&!!data);
}
const keyMap=[
 ['Текст песни','L'],
 ['Режим погружения','F11'],['Карточка трека','Ctrl','Shift','C'],
 ['Воспроизведение и пауза','Пробел'],['Предыдущий и следующий трек','↑','↓'],
 ['Перемотка на 5 секунд','←','→'],['Громкость','−','+'],
 ['Сохранить момент','M'],['Включить или выключить звук','Shift','M'],['Поиск','Ctrl','K'],['Мини-плеер','Ctrl','M'],
 ['Обновить медиатеку','F5'],['Начало и конец повтора','[',']'],
 ['Включить следующим из поиска','Shift','Enter'],['Найти текущий трек','Ctrl','L'],
 ['Снять повтор фрагмента','Esc'],['Меню трека','Правый клик']
];
function shortcuts(){
 $('keys').replaceChildren(...keyMap.map(([label,...keys])=>{
  const line=el('div','row keyLine');
  line.append(el('span','grow',tr(label)),...keys.map(k=>el('kbd','',tr(k))));
  return line
 }))
}
function settingsPage(name,animate=true){
 for(const b of $$('[data-page]')){
  const isActive=b.dataset.page===name;
  b.classList.toggle('chosen',isActive);b.setAttribute('aria-pressed',String(isActive));
  $(b.dataset.page).hidden=!isActive
 }
 $('prefs').scrollTop=0;
 if(animate)motion($(name),[{opacity:0,translate:'0 5px'},{opacity:1,translate:'0 0'}],240)
}
for(const b of $$('[data-page]'))b.onclick=()=>settingsPage(b.dataset.page);
settingsPage('general',false);
$('prefs').addEventListener('close',()=>settingsPage('general',false));
shortcuts();
let setCount=0;
function sourceSummary(n){
 setCount=n;
 const stat=(count,ru,en)=>fmt(count)+' '+(language==='en'?en[count===1?0:1]:countName(count,ru));
 $('sourceInfo').textContent=[
  stat(n,['набор карт','набора карт','наборов карт'],['beatmap set','beatmap sets']),
  stat(rows.filter(t=>t.hasAudio).length,['аудиозапись','аудиозаписи','аудиозаписей'],['audio file','audio files']),
  stat(sets.length,['коллекция','коллекции','коллекций'],['collection','collections'])
 ].join(' · ')
}
function translateStudio(){
 for(const b of $$('[data-theme-key]'))b.lastChild.textContent=tr(themes[b.dataset.themeKey][0]);
 for(const b of $$('[data-preset]'))b.firstChild.textContent=tr(b.dataset.preset);
 for(const b of $$('[data-curve]'))b.textContent=tr(b.dataset.curve);
 $$('[data-band]').forEach((input,i)=>input.title=freq[i]+tr(' Гц'))
}
function notifyLanguage(){post('language',{playing:!player.paused})}
translateStudio();notifyLanguage();
window.addEventListener('aoi-language',()=>{
 notifyLanguage();translateStudio();updateStudio();shortcuts();updateFrame();paintPlayStatus();
 prefs();timerLabel();paintModes();paintHeart();
 $('entryTitle').textContent=current?tr('Сменить папку'):tr('Выбери папку osu!');
 $('pickError').textContent=localError(sourceError);
 for(const node of $$('.picked'))node.textContent=tr('Подключено');
 if(root)$('status').title=root+tr(' · Сменить папку');
 if(current){
  const t=current;
  trackLinks(t);image.alt=tr('Фон карты');
  $('play').title=player.paused?tr('Слушать (Пробел)'):tr('Пауза (Пробел)');
  $('queue').title=fmt(up.length)+tr(' в очереди');
  $('format').textContent=t.hasAudio?t.format:tr('Только фон');
  setText('mapper',tr('Карта от ')+t.mapper+(t.variant?'  ·  '+t.variant:'')+(t.setId>0?'  ·  #'+t.setId:''));
  sourceSummary(setCount);libraryTitle();
  sortRows(true);renderFollowing();paintWave();
 }
 $('toast').hidden=true
});

// Animate the viewport once. Recycled rows can change songs while a transition runs.
function enterLibrary(){
 if(!focusMode&&!document.documentElement.classList.contains('software'))
  motion(scrollEl,[{opacity:.5,transform:'translateY(7px)'},{opacity:1,transform:'none'}],230)
}
for(const id of ['all','faves'])$(id).addEventListener('click',enterLibrary);
window.addEventListener('aoi-ready',enterLibrary);
$('fxTab').addEventListener('click',()=>motion($('rack'),[{opacity:.25,translate:'-8px'},{opacity:1,translate:'0'}],230));
$('eqTab').addEventListener('click',()=>motion($('eqRack'),[{opacity:.25,translate:'8px'},{opacity:1,translate:'0'}],230));
for(const id of ['shuffle','repeat','prev','next','mute','play'])$(id).addEventListener('click',()=>{
 const direction=id==='prev'?-1:id==='next'?1:0;
 if(direction)motion($(id),[{translate:'0'},{translate:direction*4+'px',offset:.35},{translate:'0'}],290);
 else motion($(id),[{scale:.9},{scale:1.04,offset:.6},{scale:1}],290)
});
for(const button of $$('button[title]'))if(!button.textContent.trim()&&!button.hasAttribute('aria-label'))button.setAttribute('aria-label',button.title);
const labels=new MutationObserver(records=>{
 for(const {target} of records)if(target.title)target.setAttribute('aria-label',target.title)
});
for(const b of $$('button[title]'))if(!b.textContent.trim())labels.observe(b,{attributes:true,attributeFilter:['title']});

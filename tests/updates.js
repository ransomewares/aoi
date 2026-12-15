// Isolated QA only. The production browser command is disabled in this build.
(async()=>{
 const log=(data,quit=false)=>window.__TAURI__.core.invoke('message',{msg:{type:'qa',data,quit}});
 const check=(v,m)=>{if(!v)throw Error(m)};
 const wait=async q=>{for(let i=0;i<240;i++){if(q())return;await new Promise(r=>setTimeout(r,50))}throw Error('Timeout '+q)};
 const liveFetch=window.fetch,previous=localStorage.aoiRelease;
 const restore=()=>{
  window.fetch=liveFetch;
  if(previous==null)localStorage.removeItem('aoiRelease');else localStorage.aoiRelease=previous
 };
 try{
  check(!localStorage.aoiActive,'QA not isolated');player.muted=true;
  await wait(()=>current&&version&&!loading);
  const song=rows.find(t=>t.hasAudio&&t.seconds>90&&t.format==='MP3');
  pick(song,true);await wait(()=>ready&&player.currentTime>.2);
  const before=player.currentTime;
  const button=$('checkUpdate'),badge=$('updateBadge'),dialog=$('updatePrompt');
  const installed=$('appVersion').textContent.split(' ')[1];
  const tag='v'+installed,asset={name:'aoi.exe',state:'uploaded',size:1200};
  let release,checks=0;
  window.fetch=async (url,options)=>{
   if(url!=='https://api.github.com/repos/ransomewares/aoi/releases/latest')return liveFetch(url,options);
   checks++;
   check(options.credentials==='omit'&&options.referrerPolicy==='no-referrer','Unexpected request');
   return release?Response.json(release):new Response(null,{status:503})
  };
  $('settings').click();
  for(const entry of [null,{tag_name:null},{tag_name:'v1.0.0'},{tag_name:tag},{tag_name:'v30.0.0-beta.1'},
    {draft:true},{prerelease:true},{assets:[]},{assets:[{...asset,state:'open'}]}]){
   release=entry&&{tag_name:'v30.0.0',draft:false,prerelease:false,assets:[asset],...entry};
   button.click();await wait(()=>!button.disabled);
   check(badge.hidden&&!dialog.open,'Unexpected update prompt at check '+checks)
  }
  release={tag_name:'v'+installed.split('.')[0]+'.100.0',draft:false,prerelease:false,assets:[asset]};
  button.click();await wait(()=>dialog.open);
  check(!badge.hidden&&$('newVersion').textContent===release.tag_name.slice(1),'Numeric comparison');
  $('releasePage').click();await wait(()=>!$('releasePage').disabled);
  check(dialog.open&&$('updateError').hidden,'Release notes');
  dialog.close();$('prefs').close();badge.click();check(dialog.open,'Badge does not open prompt');
  $('releaseDownload').click();await wait(()=>!dialog.open);
  $('prefs').showModal();
  window.dispatchEvent(new CustomEvent('aoi-edition',{detail:true}));
  button.click();await wait(()=>!button.disabled);
  check(!dialog.open&&badge.hidden,'Missing installer should not be offered');
  release.assets.push({...asset,name:'aoi-setup.exe'});
  button.click();await wait(()=>dialog.open);
  check(/setup|установщик/i.test($('releaseDownload').textContent),'Incorrect edition');
  $('releaseDownload').click();await wait(()=>!dialog.open);$('prefs').close();
  check(checks===12&&!player.paused&&current===song&&player.currentTime>=before,'Interrupted song');
  restore();await log(['updates-pass',installed,checks],true)
 }catch(e){restore();await log(['failed',String(e),e.stack?.slice(0,200)],true)}
})();

// Isolated QA only. The live request uses a fixed public song title.
(async()=>{
 const log=(data,quit=false)=>window.__TAURI__.core.invoke('message',{msg:{type:'qa',data,quit}});
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const wait=async q=>{for(let i=0;i<230;i++){if(q())return;await sleep(50)}throw Error('Timeout '+q)};
 const check=(v,m)=>{if(!v)throw Error(m)};
 const saved=localStorage.getItem('catalogSearch'),original=window.fetch;
 const type=q=>{$('query').value=q;$('query').dispatchEvent(new Event('input'))};
 const toggle=$('onlineSearch');
 let result;
 try{
  check(!localStorage.aoiActive,'Not isolated');decks.forEach(deck=>deck.muted=true);
  await wait(()=>current&&version&&!loading);
  const a=rows.find(t=>t.pics.length&&t.hasAudio&&t.format==='MP3'&&t.seconds>80);
  pick(a,true);await wait(()=>ready&&player.currentTime>.25&&image.naturalWidth);
  let interrupted=0;
  player.addEventListener('pause',()=>interrupted++);player.addEventListener('loadstart',()=>interrupted++);
  if(!toggle.checked)toggle.click();
  const installed=new Set(rows.map(t=>t.setId));
  const live=['Future Cake','Yoru ni Kakeru','Mou Ii Kai','Kira Kira Days','Koisuru Asteroid'].find(q=>librarySearch.run(rows,q).length<=3);
  check(live,'Need fewer local matches');
  type(live);await wait(()=>$('catalogCards').children.length||$('catalogStatus').querySelector('button')||$('catalogStatus').textContent===tr('На osu! больше совпадений нет.'));
  check($('catalogCards').children.length,'Live search '+$('catalogStatus').textContent);
  const links=[...$('catalogCards').children];check(links.every(b=>!installed.has(Number(b.title.split('#').at(-1)))),'Installed map returned');
  await Promise.race([sleep(5800),Promise.all(links.map(b=>b.querySelector("img")?.decode().catch(()=>{})))]);await log(['live-search',links.length,links.filter(b=>b.querySelector('img')?.naturalWidth).length]);
  let calls=0;
  window.fetch=(url,options)=>{
   if(!String(url).endsWith('/v1/catalog'))return original(url,options);
   calls++;
   if(options.body==='zzqa offline lookup')return Promise.reject(Error('offline'));
   return new Promise(resolve=>setTimeout(()=>resolve(Response.json({maps:[
    {id:rows.find(t=>t.setId>0).setId,title:'installed',artist:'a',creator:'x'},
    {id:4294967193,title:options.body,artist:'OK',creator:'c'}
   ]})),options.body==='zzqa slow lookup'?1100:5))
  };
  type('zzqa slow lookup');await wait(()=>calls===1);
  type('zzqa fast lookup');await sleep(1250);
  check($('catalogCards').children.length===1&&$('catalogCards').textContent.includes('zzqa fast lookup'),'Stale response '+[calls,shown.length,$('catalogCards').children.length,$('catalogStatus').textContent]);
  type('zzqa offline lookup');await wait(()=>$('catalogStatus').querySelector('button'));
  toggle.click();type('privacy test');await sleep(810);
  check(calls===3&&$('catalog').hidden,'Disabled setting');
  toggle.click();type('https://osu.ppy.sh/beatmapsets/42');await sleep(810);
  check(calls===3&&$('catalog').hidden,'URL sent');
  type('');check(!interrupted&&!player.paused&&current===a,'Playback interrupted');
  result=['catalog-pass',calls,interrupted]
 }catch(error){result=['catalog-failed',String(error),error.stack?.slice(0,100)]}
 finally{
  window.fetch=original;
  if(saved===null)localStorage.removeItem('catalogSearch');else localStorage.setItem('catalogSearch',saved);
  await log(result,true)
 }
})();

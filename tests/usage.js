// Isolated QA only. No live usage reports.
(async()=>{
 const log=(data,quit=false)=>window.__TAURI__.core.invoke('message',{msg:{type:'qa',data,quit}});
 const test=(ok,text)=>{if(!ok)throw Error(text)};
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const real=window.fetch,packets=[];
 window.fetch=(url,options)=>{
  if(!String(url).endsWith('/v1/usage'))return real(url,options);
  packets.push({data:JSON.parse(options.body),options});
  return Promise.resolve(new Response(null,{status:204}))
 };
 try{
  test(!localStorage.aoiActive&&!localStorage.aoiUsageV1,'Requires a clean QA guest');
  for(let i=0;i<600&&!current;i++)await sleep(50);
  test(current&&version&&!loading,'library');
  test(!$('shareUsage').checked,'initial choice');
  window.aoiPlaybackTime(29999);test($('usageNotice').hidden,'premature');
  window.aoiPlaybackTime(1);
  test(!$('usageNotice').hidden&&packets.length===0,'silent before consent');
  $('usageDecline').click();window.aoiPlaybackTime(35000);
  test(!packets.length&&$('usageNotice').hidden,'decline');
  $('shareUsage').click();
  test(packets.length===1&&packets[0].data.seconds===0,'prior history must stay local');
  window.aoiPlaybackTime(32999);
  window.dispatchEvent(new Event('online'));
  const {data,options}=packets.at(-1);
  test(Object.keys(data).sort().join()==='day,id,playing,seconds,version','unexpected fields');
  test(data.seconds===32&&data.id===packets[0].data.id&&options.credentials==='omit','elapsed time');
  $('shareUsage').click();window.dispatchEvent(new Event('online'));
  test(packets.length===2&&localStorage.aoiUsageV1==='false','opt out');
  localStorage.removeItem('aoiUsageV1');
  await log(['usage-pass',packets.length],true)
 }catch(e){await log(['failed',String(e)],true)}
})();

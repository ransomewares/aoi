// Only bounded, escaped labels enter the page. App links use the set ID.
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export function sharePage(url,en,map){
 const id=url.pathname.split('/')[2],room=!id
 const tx=(ru,eng)=>en?eng:ru
 const time=Math.max(0,Math.min(86400,Number(url.searchParams.get('t'))||0))
 const param=url.searchParams.get('fx')
 const fx=/^[\d,.-]{1,145}$/.test(param)?param:'0'
 const preset=['Original','Speed Up','Nightcore','Daycore','Daybreak','Slowed + Reverb','Double Time','Half Time'][fx]||'Custom FX'
 const stamp=Math.floor(time/60)+':'+String(Math.floor(time%60)).padStart(2,'0')
 const safe=map&&String(map.id)===id&&!map.nsfw
 const label=k=>(url.searchParams.get(k)||'').replace(/[\p{Cc}\p{Cf}]/gu,'').trim().slice(0,90)
 const title=escape(room?tx('Послушаем вместе?','Listen together?'):safe?map.title:label('title')||'osu! #'+id)
 const artist=escape(room?tx('По приглашению · Комната aoi','Invitation · aoi room'):safe?map.artist:label('artist')||'osu! beatmap')
 const cover=!room&&(!map||safe)?'https://assets.ppy.sh/beatmaps/'+id+'/covers/cover@2x.jpg':''
 const variant=/^[mh][a-f0-9]{1,64}$/.test(url.searchParams.get('v'))?'&amp;v='+url.searchParams.get('v'):''
 const subtitle=room?tx('Открой приглашение в aoi и подтверди вход. Музыка играет из твоих карт.','Open the invitation in aoi and confirm to join. Music plays from your own maps.'):stamp+' &nbsp;·&nbsp; '+preset
 const site='https://ransomewares.github.io/aoi/'+(en?'en/':'')
 const nonce=crypto.randomUUID().replaceAll('-','')
 const open=room?'':'href="aoi://song/'+id+'?t='+time+'&amp;fx='+fx+variant+'"'
 return new Response(`<!doctype html><html lang="${en?'en':'ru'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>${title} · ${artist} · aoi</title><meta name="theme-color" content="#fe91b8"><meta property="og:site_name" content="aoi · osu! music player">
 <meta property="og:title" content="${title} · ${artist}"><meta property="og:description" content="${subtitle}"><meta property="og:type" content="website">
 ${cover?'<meta property="og:image" content="'+cover+'"><meta name="twitter:card" content="summary_large_image">':''}
 <style>
 *{box-sizing:border-box}body{margin:0;background:#100e16;color:#fff4fb;font:500 16px/1.5 system-ui;min-height:100svh;display:grid;place-items:center;padding:22px}
 body:before{content:'';position:fixed;inset:0;z-index:-1;background:radial-gradient(ellipse at 24% 0%,#a957753d,transparent 58%),radial-gradient(ellipse at 93% 94%,#704acce0 -100%,transparent 60%)}
 main{width:min(100%,560px);min-width:0}header,footer{display:flex;align-items:center;justify-content:space-between;margin:18px 4px;gap:14px;flex-wrap:wrap}
 b{font-size:30px;letter-spacing:-.08em;color:#ff9abe}article{padding:10px;border:1px solid #ffffff20;background:#201e29;border-radius:30px;box-shadow:0 40px 90px #07061066}
 .cover{aspect-ratio:2.55;border-radius:21px;background:linear-gradient(120deg,#ea739e,#8468b7 60%,#222439);overflow:hidden;position:relative;display:grid;place-items:center}
 .cover img{width:100%;height:100%;object-fit:cover;position:absolute}.wave{display:flex;align-items:center;gap:4px;height:60%}.wave i{background:#fffc;width:4px;border-radius:9px}
 section{padding:clamp(10px,4vw,25px)}h1{font-size:clamp(26px,5vw,41px);letter-spacing:-.045em;line-height:1.13;margin:10px 0;overflow-wrap:anywhere}
 p{margin:13px 0 25px;color:#c5bbce}span{color:#ffa3c5;font-weight:650}a,button{color:#d9cfdc;font:inherit;font-weight:600;text-decoration:none;cursor:pointer;background:none;border:0;padding:0}
 #open{display:block;text-align:center;padding:14px 12px;color:#270e20;background:#ff98bd;border-radius:14px;font-weight:750}#open:not([href]){opacity:.5;pointer-events:none}
 footer,header{font-size:14px}a:hover,button:hover{filter:brightness(1.16)}
 </style></head><body><main><header><a href="${site}"><b>aoi</b></a><span>${room?'Listen Together':'Song Link'}</span></header>
 <article><div class="cover"><div class="wave">${Array.from({length:31},(_,i)=>'<i style="height:'+Math.floor(10+68*Math.abs(Math.sin(i*.65)*Math.sin(i*.21)))+'%"></i>').join('')}</div>
 ${cover?'<img referrerpolicy="no-referrer" src="'+cover+'" alt="">':''}</div>
 <section><span>${artist}</span><h1>${title}</h1><p>${subtitle}</p>
 <a id="open" ${open}>${tx('Открыть в aoi','Open in aoi')} ↗</a></section></article>
 <footer><button id="copy">${tx('Копировать ссылку','Copy link')}</button>
 ${room?'':'<a href="https://osu.ppy.sh/beatmapsets/'+id+'">osu! ↗</a>'}
 <a href="https://github.com/ransomewares/aoi/releases/latest/download/aoi-setup.exe">${tx('Скачать aoi','Download aoi')} ↓</a></footer>
 <script nonce="${nonce}">const key=location.hash.slice(1);if(${room}&&/^[a-f0-9]{64}$/.test(key))document.querySelector('#open').href='aoi://room/'+key;
 document.querySelector('#copy').onclick=async function(){try{await navigator.clipboard.writeText(location.href);this.textContent='✓ ${tx('Скопировано','Copied')}'}catch{prompt('aoi',location.href)}};</script>
 </main></body></html>`,{headers:{'Content-Type':'text/html;charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'unsafe-inline'; img-src https://assets.ppy.sh; base-uri 'none'; frame-ancestors 'none'",'Referrer-Policy':'no-referrer','Cache-Control':'no-store','X-Robots-Tag':'noindex'}})
}

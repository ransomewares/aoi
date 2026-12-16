// Same-origin pages only. The static site never receives an owner session or any metrics.
import {dashboard} from './dashboard.mjs'
const bloom=`<svg viewBox="0 0 40 40" width="36" height="36" aria-hidden="true">${[0,72,144,216,288].map(r=>'<path fill="currentColor" transform="rotate('+r+' 20 20)" d="M20 17C15 15 11 8 15 3L20 6 25 3C29 8 25 15 20 17"/>').join('')}<circle cx="20" cy="20" r="2" fill="currentColor"/></svg>`
const styles=`
:root{color-scheme:dark;--ink:#faf6fb;--mute:#aba6b9;--line:#ffffff13;--pink:#ff9eba;--mint:#86e1cc;--lilac:#bba2ff;font:15px/1.5 "Segoe UI Variable","Segoe UI",system-ui,sans-serif;background:#100e16;color:var(--ink)}
*{box-sizing:border-box}body,h1,h2,p{margin:0}body{background:radial-gradient(ellipse at 86% 0%,#6a345739,transparent 50%),radial-gradient(ellipse at 9% 62%,#44326c28,transparent 57%);min-height:100vh;padding:0 clamp(18px,5vw,82px) 36px}
a,button{font:inherit;font-weight:600;color:inherit;text-decoration:none;cursor:pointer;border:none;background:none;transition:background .16s,color .16s}
a:focus-visible,button:focus-visible{outline:2px solid var(--pink);outline-offset:3px}
header,main{max-width:1170px;margin:auto}header,.row,.logo,.live,.top,.period,.legend{display:flex;align-items:center;gap:14px}
header{height:88px;border-bottom:1px solid var(--line)}.logo{font-size:35px;font-weight:750;line-height:1;letter-spacing:-.07em;gap:9px}.logo svg,.vinyl svg{color:var(--pink)}
.tag{color:var(--mute);font-size:14px;border-left:1px solid #ffffff24;padding-left:17px;margin-left:4px}form{margin:0}.ml{margin-left:auto}
.exit,.period{border:1px solid var(--line);border-radius:14px;background:#ffffff04}.exit{font-size:14px;color:#dad2e0;padding:8px 17px}.exit:hover,.period button:hover{background:#ffffff10}
h1{font-size:clamp(34px,4vw,50px);line-height:1.13;letter-spacing:-.052em;font-weight:690}
h2{font-size:20px;letter-spacing:-.035em;font-weight:650}p,small,footer, .muted{color:var(--mute)}small,footer,.legend{font-size:13px}
.top{margin:39px 0 27px;align-items:flex-end;justify-content:space-between}.top p{margin-top:8px;font-size:14px}
.live{gap:9px;color:var(--mint);font-size:14px;font-weight:600}.live i,.legend i{width:8px;height:8px;display:inline-block;background:currentColor;border-radius:50%}.live i{box-shadow:0 0 0 5px #93f4d813}.live.error{color:#ffa197}
.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
article{min-width:0;background:linear-gradient(125deg,#201d2af0,#1b1924ef);border:1px solid var(--line);border-radius:24px;padding:24px;position:relative;overflow:hidden}
.value{font-size:clamp(32px,3vw,45px);font-weight:655;letter-spacing:-.045em;line-height:1.1;margin:13px 0 8px;display:block;font-variant-numeric:tabular-nums}
.metric{font-size:15px;color:#e5dfeb;font-weight:555}.hero{background:linear-gradient(135deg,#472738,#302032 65%,#332034)}.hero .value{color:#ffb1c8}
.wave{position:absolute;right:9px;bottom:25px;height:88px;display:flex;gap:3px;align-items:center;transform:rotate(-9deg);mask-image:linear-gradient(90deg,transparent,#000)}.wave i{border-radius:9px;width:3px;background:linear-gradient(#ffbdcc,#cb82fb)}
.chart{grid-column:span 3;padding:25px 26px}.side{display:flex;flex-direction:column;justify-content:space-between;gap:14px}.side hr{border:0;border-bottom:1px solid var(--line);margin:0}
.period{margin-left:auto;padding:3px;gap:2px}.period button{border-radius:10px;font-size:13px;color:var(--mute);padding:6px 12px}.period [aria-pressed=true]{background:#ffffff15;color:white}
.legend{gap:20px;margin-top:12px;flex-wrap:wrap;color:#cdc6d6}.legend i{margin-right:6px}.legend span:first-child i{color:var(--pink)}.legend span:nth-child(2) i{color:var(--lilac)}
#plot{height:223px;position:relative;margin:12px 0 2px}#plot svg{width:100%;height:100%;display:block;overflow:visible}
#tip{position:absolute;top:3px;pointer-events:none;white-space:pre-line;background:#14121efa;border:1px solid #ffffff20;box-shadow:0 8px 22px #0003;border-radius:13px;padding:10px 14px;min-width:142px;font-size:13px}
#versions{display:grid;gap:16px;margin-top:20px}.version{display:grid;grid-template-columns:80px 1fr 68px;gap:12px;align-items:center;font-size:14px}.bar{height:8px;border-radius:6px;background:#ffffff0b;overflow:hidden}.bar i{display:block;height:100%;background:linear-gradient(90deg,#c59dfc,#ffa6be);border-radius:6px}.version b{text-align:right;font-weight:600}
.wide{grid-column:span 2}.accent{color:var(--mint)}.pair{display:flex;align-items:center;gap:24px;margin-top:12px}.ring{position:relative;display:grid;place-items:center;flex:none;width:98px;height:98px;border-radius:100%;background:conic-gradient(var(--mint) var(--pct,0%),#ffffff0d 0)}
.ring span{display:grid;place-items:center;width:83px;height:83px;border-radius:50%;background:#201e2b;font-size:22px;font-weight:650;letter-spacing:-.05em}
footer{padding:21px 3px;line-height:1.8}.note{font-size:14px;color:#bbb3c6;margin-top:14px}.empty{position:absolute;inset:30px 8px 45px;display:grid;place-content:center;text-align:center;background:#1f1c29ce;border-radius:18px;color:#cec7db}
.gate{min-height:calc(100vh - 150px);display:grid;place-items:center;text-align:center}.gate section{max-width:445px;padding:38px 0}
.gate h1{font-size:41px;margin:32px 0 14px}.gate p{max-width:340px;margin:0 auto 30px}
.cta{display:inline-flex;align-items:center;gap:28px;padding:14px 23px;border-radius:17px;background:#ffa6c1;color:#26131f}.cta:hover{background:#ffc2d3}
.vinyl{display:grid;place-items:center;margin:auto;width:180px;height:180px;border-radius:50%;background:repeating-radial-gradient(circle,#ffffff15 0 1px,transparent 1px 5px),conic-gradient(#201a28,#77516d,#181622,#181520,#534860,#1e1928);box-shadow:0 0 0 5px #130f1a,0 0 0 6px #ffffff18,0 10px 96px #e580b740}
.vinyl svg{background:#ffacc4;width:72px;height:72px;border-radius:50%;padding:12px;color:#3c1a32;animation:rotate 16s linear infinite}
.chart{display:flex;flex-direction:column}#plot{flex:1;min-height:203px}
.totals{display:flex;gap:14px;justify-content:space-between;font-size:13px;border-top:1px solid var(--line);margin-top:14px;padding-top:16px;color:var(--mute)}
.totals b{display:block;color:var(--ink);font-size:19px;font-weight:600;letter-spacing:-.03em}
@keyframes rotate{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.vinyl svg{animation:none}}
@media(max-width:980px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}.chart,.side{grid-column:span 2}.side{flex-direction:row;align-items:center}.side hr{display:none}.side>div{flex:1}.wave{opacity:.52}}
@media(max-width:630px){header{height:72px;gap:7px}.tag{padding-left:12px;font-size:12px}.top{align-items:flex-start;flex-direction:column;margin:26px 0 18px}.grid{gap:10px}article,.chart{padding:16px;border-radius:18px}.value{margin:8px 0 6px}.wave{display:none}.side{display:grid;grid-template-columns:1fr 1fr}.side>div:last-child{grid-column:span 2}.legend{gap:10px}.period button{padding:6px 8px;font-size:12px}.row{gap:4px}.pair{gap:15px}h2{font-size:18px}.metric{font-size:14px}small{font-size:12px}.gate h1{font-size:33px}.chart h2{max-width:46%}#plot{height:190px}.exit{padding:7px 10px}}
`
const card=(label,id,caption,extra='')=>`<div><div class="metric">${label}</div><b class="value" id="${id}">—</b><small>${caption}</small>${extra}</div>`
const view=()=>`<div class="top"><div><h1>Аудитория</h1><p id="stamp">Получаем данные…</p></div><div class="live" role="status"><i></i><span id="status">Подключение</span></div></div>
<div class="grid">
<article class="hero">${card('Сейчас в aoi','online','За 5 минут')}<div aria-hidden="true" class="wave">${Array.from({length:31},(_,i)=>'<i style="height:'+Math.round(9+Math.abs(Math.sin(i*.65)*Math.sin(i*.17))*71)+'px"></i>').join('')}</div></article>
<article>${card('Слушают сейчас','playing','Последний сигнал')}</article>
<article>${card('Активны сегодня','dau','С начала суток')}</article>
<article>${card('Новые сегодня','fresh','Впервые на связи')}</article>
<article class="chart"><div class="row"><h2>Активность</h2><div class="period"><button data-days="7" aria-pressed="true">7 дней</button><button data-days="30" aria-pressed="false">30 дней</button></div></div>
<div class="legend"><span><i></i>Активные установки</span><span><i></i>Слушали от 30 с</span></div>
<div id="plot" tabindex="0" role="group" aria-label="График по дням. Для просмотра используй стрелки влево и вправо"></div>
<div class="totals"><div>Пик за день<b id="peak">—</b></div><div>Новые<b id="newTotal">—</b></div><div>Слушали в среднем за день<b id="average">—</b></div></div></article>
<article class="side">${card('За 7 дней','wau','Уникальные установки')}<hr>${card('За 30 дней','mau','Уникальные установки')}<hr>${card('Время в музыке','duration','За 30 дней')}</article>
<article class="wide"><h2>Версии плеера</h2><div id="versions"></div><p class="note">Последняя версия каждой установки за 30 дней.</p></article>
<article class="wide"><h2>Вернулись через неделю</h2><div class="pair"><div class="ring"><span id="ratio">—</span></div><div><strong id="retention">Ожидаем данные</strong><p class="note">Доля установок, активных на седьмой день после первого отчёта. Учитываем 30 завершённых групп по дате первого отчёта.</p></div></div></article>
</div><footer>Только установки, на которых разрешена статистика. Часовой пояс UTC. Сегодня слушали не менее 30 секунд — <b id="listeners">—</b>.<br>После отключения статистики данные перестают обновляться. История отчётов хранится до 90 дней.</footer>`
function gate(kind){
 const [title,desc]=({
  welcome:['Вход для владельца','Войди через osu!, чтобы посмотреть активность слушателей aoi.'],
  denied:['Доступ закрыт','Этот аккаунт osu! не является владельцем aoi.'],
  cancelled:['Вход отменён','Данные остаются закрытыми. Попробуй войти снова.'],
  error:['Связь прервалась','Не удалось подтвердить профиль osu!. Попробуй ещё раз.']
 })[kind]
 return `<div class="gate"><section><div class="vinyl">${bloom}</div><h1>${title}</h1><p>${desc}</p><a class="cta" href="/admin/sign-in">Войти через osu! <span>↗</span></a></section></div>`
}
export function adminPage(kind,nonce){
 const full=kind==='dashboard'
 const body=`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>aoi · Для владельца</title><style>${styles}</style><body>
 <header><a class="logo" href="https://ransomewares.github.io/aoi/">${bloom}aoi</a><span class="tag">Для владельца</span>${full?'<form class="ml" method="post" action="/admin/logout"><button class="exit">Выйти</button></form>':''}</header>
 <main>${full?view():gate(kind)}</main>${full?'<script nonce="'+nonce+'">('+dashboard.toString()+')()</script>':''}</body></html>`
 return new Response(body,{status:kind==='denied'?403:kind==='error'?502:200,headers:{
  'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','Referrer-Policy':'no-referrer',
  'X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY',
  'Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
 }})
}

// No references to sessions or profiles. Dates are integer UTC days, assigned by the Worker.
const DAY=86400
export const dayAt=now=>Math.floor(now/DAY)
export function validReport(data){
 return data && typeof data==='object' && !Array.isArray(data) && Object.keys(data).length===5 &&
   typeof data.id==='string' && /^[a-f0-9]{32}$/.test(data.id) &&
   typeof data.version==='string' && /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(data.version) &&
   Number.isSafeInteger(data.day) && typeof data.playing==='boolean' &&
   Number.isSafeInteger(data.seconds) && data.seconds>=0 && data.seconds<=DAY
}
export async function record(db,instance,data,now){
 // One row per installation per day. Repeated or late packets cannot add the same seconds twice.
 const day=dayAt(now)
 await db.prepare(`INSERT INTO usage_daily(instance,day,first_day,seen,playing,seconds,version)
 VALUES(?1,?2,coalesce((SELECT first_day FROM usage_daily WHERE instance=?1 ORDER BY day DESC LIMIT 1),?2),?3,?4,?5,?6)
 ON CONFLICT(instance,day) DO UPDATE SET
   seen=excluded.seen,playing=excluded.playing,seconds=max(usage_daily.seconds,excluded.seconds),version=excluded.version
 WHERE excluded.seen>=usage_daily.seen`).bind(instance,day,now,Number(data.playing),data.seconds,data.version).run()
}
export async function snapshot(db,now,live=false){
 const today=dayAt(now)
 const query=(sql,...args)=>db.prepare(sql).bind(...args)
 const presence=query(`WITH recent AS (
 SELECT playing,row_number() OVER (PARTITION BY instance ORDER BY seen DESC) AS rank
 FROM usage_daily WHERE day>=? AND seen>?)
 SELECT count(*) AS online,coalesce(sum(playing),0) AS playing FROM recent WHERE rank=1`,dayAt(now-300),now-300)
 if(live)return {now,...await presence.first()}
 const [active,summary,timeline,versions,retention]=await db.batch([
  presence,
  query(`SELECT count(DISTINCT CASE WHEN day=?1 THEN instance END) AS dau,
    count(DISTINCT CASE WHEN day>=?1-6 THEN instance END) AS wau,
    count(DISTINCT instance) AS mau,coalesce(sum(seconds),0) AS seconds,
    count(DISTINCT CASE WHEN day=?1 AND seconds>=30 THEN instance END) AS listeners
    FROM usage_daily WHERE day>=?1-29`,today),
  query(`SELECT day,count(*) AS active,sum(day=first_day) AS fresh,sum(seconds>=30) AS listeners,
   sum(seconds) AS seconds FROM usage_daily WHERE day>=? GROUP BY day ORDER BY day`,today-29),
  query(`WITH latest AS (SELECT version,row_number() OVER (PARTITION BY instance ORDER BY day DESC) AS rank
   FROM usage_daily WHERE day>=?) SELECT version,count(*) AS n FROM latest WHERE rank=1
   GROUP BY version ORDER BY n DESC,version DESC LIMIT 20`,today-29),
  query(`SELECT count(*) AS eligible,count(r.instance) AS returned FROM usage_daily f
   LEFT JOIN usage_daily r ON r.instance=f.instance AND r.day=f.day+7
   WHERE f.day=f.first_day AND f.day BETWEEN ? AND ?`,today-37,today-8)
 ])
 const days=new Map(timeline.results.map(x=>[x.day,x]))
 return {now,...active.results[0],...summary.results[0],retention:retention.results[0],versions:versions.results,
   days:Array.from({length:30},(_,i)=>days.get(today-29+i)||{day:today-29+i,active:0,fresh:0,listeners:0,seconds:0})}
}

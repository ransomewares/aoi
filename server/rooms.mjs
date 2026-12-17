// A room lives only for as long as someone is connected. No song files,
// chat, member list or playback history are written to durable storage.
const validId=n=>Number.isSafeInteger(n)&&n>=1&&n<1e9
const validTrack=t=>t&&validId(t.id)&&typeof t.key==='string'&&/^[smh][0-9a-f]{1,64}$/.test(t.key)
const track=t=>({id:t.id,key:t.key})
export function statePacket(m){
 if(!validTrack(m?.track)||typeof m.playing!=='boolean'||!Number.isFinite(m.at)||m.at<0||m.at>86400||
   typeof m.fx!=='string'||!/^[\d,.-]{1,145}$/.test(m.fx)||!Array.isArray(m.next)||m.next.length>12||
   !m.next.every(validTrack))return null
 return {type:'state',track:track(m.track),playing:m.playing,at:m.at,fx:m.fx,next:m.next.map(track)}
}
const send=(s,m)=>{try{s.send(JSON.stringify(m))}catch{/* closing peer */}}
export class ListeningRoom{
 constructor(ctx){this.ctx=ctx}
 members(){
  return this.ctx.getWebSockets().filter(s=>s.readyState===1).map(s=>({s,...s.deserializeAttachment()}))
 }
 roster(){
  const peers=this.members()
  if(!peers.length)return
  let host=peers.find(p=>p.host)
  if(!host){
   host=peers.find(p=>!p.missing)||peers[0]
   host.s.serializeAttachment({...host.s.deserializeAttachment(),host:true})
  }
  const members=peers.map(({uid,name,missing})=>({uid,name,missing}))
  for(const p of peers)send(p.s,{type:'members',members,host:host.uid,self:p.uid})
 }
 async fetch(req){
  const u=new URL(req.url),uid=Number(u.searchParams.get('uid')),name=u.searchParams.get('name')
  if(!validId(uid)||!name||req.headers.get('Upgrade')!=='websocket')return new Response(null,{status:400})
  const peers=this.members()
  if((u.pathname==='/create')!==(!peers.length))return new Response(null,{status:404})
  if(peers.length>=12||peers.some(p=>p.uid===uid))return new Response(null,{status:409})
  const [client,socket]=Object.values(new WebSocketPair())
  this.ctx.acceptWebSocket(socket)
  socket.serializeAttachment({uid,name,host:!peers.length,missing:false,since:Date.now(),count:0,lastAdd:0})
  this.roster()
  return new Response(null,{status:101,webSocket:client,headers:{'Sec-WebSocket-Protocol':'aoi43'}})
 }
 webSocketMessage(socket,data){
  if(typeof data!=='string'||data.length>2048)return socket.close(1009,'size')
  const self=socket.deserializeAttachment(),now=Date.now()
  if(now-self.since>=5000){self.since=now;self.count=0}
  if(++self.count>60)return socket.close(1008,'rate')
  socket.serializeAttachment(self)
  let m
  try{m=JSON.parse(data)}catch{return}
  if(m?.type==='ping')return send(socket,{type:'pong'})
  const peers=this.members(),host=peers.find(p=>p.host)
  if(m?.type==='state'&&self.host){
   const state=statePacket(m)
   if(state)for(const peer of peers)if(peer.s!==socket)send(peer.s,state)
  }else if(m?.type==='pass'&&self.host){
   const to=peers.find(p=>p.uid===m.uid&&!p.host&&!p.missing)
   if(!to)return
   socket.serializeAttachment({...self,host:false})
   to.s.serializeAttachment({...to.s.deserializeAttachment(),host:true})
   this.roster()
  }else if(m?.type==='missing'&&typeof m.value==='boolean'&&self.missing!==m.value){
   socket.serializeAttachment({...self,missing:m.value});this.roster()
  }else if(m?.type==='add'&&!self.host&&host&&validTrack(m.track)&&now-self.lastAdd>=1000){
   socket.serializeAttachment({...self,lastAdd:now})
   send(host.s,{type:'add',track:track(m.track),from:self.uid})
  }else if(m?.type==='unavailable'&&self.host){
   const to=peers.find(p=>p.uid===m.uid)
   if(to)send(to.s,{type:'unavailable'})
  }else if(m?.type==='idle'&&self.host){
   for(const p of peers)if(!p.host)send(p.s,{type:'idle'})
  }
 }
 webSocketClose(socket,code){
  try{socket.close(code===1000?1000:1001)}catch{}
  this.roster()
 }
 webSocketError(socket){this.webSocketClose(socket,1001)}
}

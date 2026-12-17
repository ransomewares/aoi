'use strict';
importScripts('clip-art.js');
async function render({art,pcm,settings},webm){
 const {width,height,seconds}=settings,frames=seconds*30;
 const video={codec:webm?'vp09.00.31.08':'avc1.4d0028',width,height,framerate:30,bitrate:5200000,latencyMode:'realtime'};
 const audio={codec:webm?'opus':'mp4a.40.2',sampleRate:48000,numberOfChannels:2,bitrate:160000};
 if(!webm)video.avc={format:'avc'};
 if(!(await AudioEncoder.isConfigSupported(audio)).supported||!(await VideoEncoder.isConfigSupported(video)).supported)throw Error('codec');
 importScripts(webm?'vendor/webm-muxer.js':'vendor/mp4-muxer.js');
 const format=webm?WebMMuxer:Mp4Muxer,target=new format.ArrayBufferTarget();
 const mux=new format.Muxer({target,firstTimestampBehavior:'offset',...(webm?{}:{fastStart:'in-memory'}),
  video:{codec:webm?'V_VP9':'avc',width,height,frameRate:30},audio:{codec:webm?'A_OPUS':'aac',sampleRate:48000,numberOfChannels:2}});
 let failed;
 const error=e=>{failed=e};
 const v=new VideoEncoder({output:(chunk,meta)=>{try{mux.addVideoChunk(chunk,meta)}catch(e){error(e)}},error});
 const a=new AudioEncoder({output:(chunk,meta)=>{try{mux.addAudioChunk(chunk,meta)}catch(e){error(e)}},error});
 try{
  a.configure(audio);v.configure(video);
  const c=new OffscreenCanvas(width,height),draw=clipScene(c,art,settings),data=new Int16Array(pcm);
  const peaks=new Float32Array(frames*4),bins=new Float32Array(64);
  for(let i=0;i<peaks.length;i++){
   let sum=0;
   for(let j=i*800;j<(i+1)*800;j+=4)sum+=data[j]**2;
   peaks[i]=Math.min(1,Math.sqrt(sum/200)/14200)
  }
  let pos=0,energy=0;
  const stamp=i=>Math.round(i*1e6/30);
  for(let i=0;i<frames;i++){
   if(failed)throw failed;
   const here=i*4;
   energy=.65*energy+.35*peaks[here];
   for(let j=0;j<64;j++)bins[j]=peaks[Math.round(j*(peaks.length-1)/63)];
   draw(i/30,energy,bins);
   const frame=new VideoFrame(c,{timestamp:stamp(i),duration:stamp(i+1)-stamp(i)});
   try{v.encode(frame,{keyFrame:i%60===0})}finally{frame.close()}
   while(pos<(i+1)*1600){
    const len=Math.min(webm?960:1024,data.length/2-pos);
    if(len<=0)break;
    const block=new AudioData({format:'s16',sampleRate:48000,numberOfChannels:2,numberOfFrames:len,timestamp:Math.round(pos*1e6/48000),data:data.subarray(pos*2,(pos+len)*2)});
    try{a.encode(block)}finally{block.close()}
    pos+=len
   }
   if(i%6===0)postMessage({progress:Math.round(i/frames*96)});
   while(!failed&&(v.encodeQueueSize>5||a.encodeQueueSize>18))await new Promise(r=>setTimeout(r,4))
  }
  await Promise.all([v.flush(),a.flush()]);if(failed)throw failed;
  mux.finalize();
  postMessage({buffer:target.buffer},[target.buffer])
 }finally{if(v.state!=='closed')v.close();if(a.state!=='closed')a.close()}
}
onmessage=async({data})=>{
 try{await render(data,false)}
 catch(first){try{await render(data,true)}catch(last){postMessage({error:String(first)+' / '+String(last)})}}
 finally{data.art?.close()}
}

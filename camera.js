'use strict';
// Fælles kamerahjælp til fotokameraet (app.js) og scanningen (packing-scan.js).
// iPhone sætter kamerabilledet på pause ved systemdialoger, opkald og app-skift og starter det ikke altid igen.
window.LiveCamera={
 // Android regner bredde og højde ud fra kameraets liggende sensor og vender dem først bagefter, når telefonen holdes oprejst.
 // Beder man om et stående format dér, beskæres billedet til et liggende udsnit. Derfor bedes Android om sensorens eget 4:3-format.
 size(short,long,ratio){return /Android/i.test(navigator.userAgent)?{width:{ideal:long},height:{ideal:Math.round(long*3/4)}}:{width:{ideal:short},height:{ideal:long},...(ratio?{aspectRatio:{ideal:ratio}}:{})};},
 // Er billedet på skærmen levende? Ellers ville udløseren gemme et gammelt billede.
 ready(video,stream){const track=stream&&stream.getVideoTracks()[0];return !!track&&track.readyState==='live'&&!track.muted&&!video.paused&&video.readyState>=2;},
 // Android vibrerer her. iPhone har ikke vibrate; dér kommer trykket fra, at udløseren er en ægte kontakt (input switch), som fingeren rammer.
 haptic(){try{if(navigator.vibrate)navigator.vibrate(25);}catch(e){}},
 // Billedet tones først ind, når det kører. De første billeder på iPhone kan have et andet format, og så hopper rammen.
 reveal(video){let timer=0;const on=()=>{clearTimeout(timer);video.classList.add('shown');};video.classList.remove('shown');timer=setTimeout(on,900);if('requestVideoFrameCallback' in HTMLVideoElement.prototype)video.requestVideoFrameCallback(()=>video.requestVideoFrameCallback(on));else video.addEventListener('playing',on,{once:true});},
 // stream(): den aktive stream eller null. restart(): åbner kameraet forfra. failed(): kaldes, når tre genstarter i træk ikke gav et billede.
 watch(video,{stream,restart,failed}){
  const frames='requestVideoFrameCallback' in HTMLVideoElement.prototype;
  let current=null,seen=0,tried=0,nudged=false,restarts=0,handle=0,alive=true;
  // Ét enkelt billede lige efter et forsøg er ikke nok: først når billederne bliver ved, regnes kameraet for reddet.
  const onFrame=()=>{seen=performance.now();if(seen-tried>1500){nudged=false;restarts=0;}if(alive)handle=video.requestVideoFrameCallback(onFrame);};
  const play=()=>{const p=video.play();if(p)p.catch(()=>{});};
  const again=()=>{current=null;if(restarts>=3){restarts=0;failed();return;}restarts++;restart();};
  const check=()=>{
   const active=stream();if(!alive||!active||document.hidden)return;
   const now=performance.now(),track=active.getVideoTracks()[0];
   if(active!==current){current=active;seen=tried=now;nudged=false;if(frames){video.cancelVideoFrameCallback(handle);handle=video.requestVideoFrameCallback(onFrame);}if(track){track.addEventListener('ended',check);track.addEventListener('unmute',check);}}
   if(!track||track.readyState==='ended'){again();return;}
   if(video.paused)play();
   if(!frames||now-seen<3000)return;
   if(nudged){again();return;}
   nudged=true;seen=tried=now;video.srcObject=null;video.srcObject=active;play();
  };
  const later=()=>setTimeout(check,150),back=()=>{if(document.hidden)return;seen=performance.now();nudged=false;restarts=0;later();};
  video.addEventListener('pause',later);document.addEventListener('visibilitychange',back);window.addEventListener('pageshow',back);
  const timer=setInterval(check,1000);
  return {check,stop(){alive=false;clearInterval(timer);video.removeEventListener('pause',later);document.removeEventListener('visibilitychange',back);window.removeEventListener('pageshow',back);if(frames)video.cancelVideoFrameCallback(handle);}};
 }
};

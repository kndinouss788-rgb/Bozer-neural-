(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.BozerFilmAudioEnvelope=api;
})(typeof window!=='undefined'?window:globalThis,function(){
 'use strict';
 function schedule(gain,clip,startAt,duration){
  if(!gain||typeof gain.setValueAtTime!=='function'||typeof gain.linearRampToValueAtTime!=='function')throw new TypeError('Paramètre AudioParam invalide');
  const length=Math.max(0,Number(duration)||0);
  const start=Math.max(0,Number(startAt)||0);
  const volume=Math.max(0,Math.min(2,Number(clip&&clip.volume)||0));
  const fadeIn=Math.min(length,Math.max(0,Number(clip&&clip.fadeIn)||0));
  const fadeOut=Math.min(length,Math.max(0,Number(clip&&clip.fadeOut)||0));
  const end=start+length;
  const fadeOutStart=Math.max(start+fadeIn,end-fadeOut);
  gain.cancelScheduledValues(start);
  gain.setValueAtTime(fadeIn>0?0:volume,start);
  if(fadeIn>0)gain.linearRampToValueAtTime(volume,start+fadeIn);
  if(fadeOut>0){
   gain.setValueAtTime(volume,fadeOutStart);
   gain.linearRampToValueAtTime(0,end);
  }else gain.setValueAtTime(volume,end);
  return {start,end,volume,fadeIn,fadeOut,fadeOutStart};
 }
 return {schedule};
});
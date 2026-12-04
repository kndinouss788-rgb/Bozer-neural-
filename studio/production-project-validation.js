(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.BozerProductionProjectValidation=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const TYPES=new Set(['2d','3d','hybrid']);
const STATUSES=new Set(['idea','storyboard','layout','animation','review','done']);
function validate(value){
 const errors=[];
 if(!value||typeof value!=='object'||Array.isArray(value))return {valid:false,errors:['Le projet doit être un objet JSON.']};
 if(value.title!==undefined&&(typeof value.title!=='string'||value.title.length>100))errors.push('Titre invalide.');
 if(value.fps!==undefined&&![12,24,25,30,48].includes(Number(value.fps)))errors.push('Cadence invalide.');
 if(!Array.isArray(value.shots)||value.shots.length>500)errors.push('La liste des plans est invalide ou dépasse 500 plans.');
 const ids=new Set();
 if(Array.isArray(value.shots))value.shots.forEach((shot,index)=>{
  const prefix='Plan '+(index+1)+' : ';
  if(!shot||typeof shot!=='object'||Array.isArray(shot)){errors.push(prefix+'fiche invalide.');return;}
  if(typeof shot.id!=='string'||!shot.id.trim()||shot.id.length>120)errors.push(prefix+'identifiant invalide.');
  else if(ids.has(shot.id))errors.push(prefix+'identifiant dupliqué.');else ids.add(shot.id);
  if(shot.title!==undefined&&(typeof shot.title!=='string'||shot.title.length>100))errors.push(prefix+'titre invalide.');
  if(shot.type!==undefined&&!TYPES.has(shot.type))errors.push(prefix+'technique invalide.');
  if(shot.status!==undefined&&!STATUSES.has(shot.status))errors.push(prefix+'statut invalide.');
  if(shot.duration!==undefined&&(!Number.isFinite(Number(shot.duration))||Number(shot.duration)<.5||Number(shot.duration)>120))errors.push(prefix+'durée invalide.');
  for(const key of ['action','camera','assets'])if(shot[key]!==undefined&&(typeof shot[key]!=='string'||shot[key].length>(key==='action'?1800:key==='camera'?900:500)))errors.push(prefix+key+' invalide.');
 });
 return {valid:errors.length===0,errors};
}
return validate;
});
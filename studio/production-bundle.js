(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.BozerProductionBundle=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const SOURCES=[
 {id:'production',key:'bozerNeuralProduction.v1'},
 {id:'animation2d',key:'bozerNeuralAnimationStudio.v1'},
 {id:'scene3d',key:'bozerNeuralScene3D.v1'},
 {id:'scene3dAssets',key:'bozerNeuralScene3D.assets.v1'},
 {id:'compositor',key:'bozerNeuralCompositor.v1'}
];
function build(project,storage,now){
 if(!project||!Array.isArray(project.shots))throw new TypeError('Projet de production invalide.');
 const sources={},missing=[];
 SOURCES.forEach(source=>{
  const raw=storage&&storage.getItem(source.key);
  if(raw===null||raw===undefined){missing.push(source.id);return;}
  try{sources[source.id]=JSON.parse(raw);}catch(e){missing.push(source.id);}
 });
 const sceneAssets=Array.isArray(sources.scene3dAssets)?sources.scene3dAssets:[];
 return {
  format:'bozer-neural-production-bundle',version:1,
  createdAt:(now instanceof Date?now:new Date()).toISOString(),
  project:JSON.parse(JSON.stringify(project)),
  workshops:sources,
  manifest:{
   included:Object.keys(sources),
   unavailable:missing,
   externalBinaryAssets:sceneAssets.map(asset=>({id:asset.id,name:asset.name||'Asset 3D',storage:'local-indexeddb',included:false})),
   note:'Les fichiers binaires GLB et images stockés dans IndexedDB ne sont pas intégrés à cette archive. Ils doivent être exportés séparément depuis leur atelier.'
  }
 };
}
function validate(bundle){
 const fail=reason=>({valid:false,reason});
 if(!bundle||typeof bundle!=='object'||bundle.format!=='bozer-neural-production-bundle'||bundle.version!==1)return fail('Format de bundle BOZER NEURAL inconnu.');
 if(!bundle.project||!Array.isArray(bundle.project.shots)||bundle.project.shots.length>500||!bundle.workshops||typeof bundle.workshops!=='object'||Array.isArray(bundle.workshops)||!bundle.manifest||!Array.isArray(bundle.manifest.included)||!Array.isArray(bundle.manifest.unavailable)||!Array.isArray(bundle.manifest.externalBinaryAssets))return fail('Archive incomplète ou mal formée.');
 const allowed=new Set(SOURCES.map(source=>source.id));
 const workshopIds=Object.keys(bundle.workshops);
 if(workshopIds.some(id=>!allowed.has(id)))return fail('Atelier inconnu dans l’archive.');
 const included=bundle.manifest.included,unavailable=bundle.manifest.unavailable;
 if(new Set(included).size!==included.length||new Set(unavailable).size!==unavailable.length)return fail('Manifeste contenant des entrées dupliquées.');
 if(included.length!==workshopIds.length||included.some(id=>!workshopIds.includes(id)))return fail('Manifeste incohérent avec les ateliers présents.');
 if(unavailable.some(id=>!allowed.has(id)||included.includes(id))||included.length+unavailable.length!==SOURCES.length)return fail('Liste des ateliers absents incohérente.');
 const shots=bundle.project.shots,ids=new Set();
 for(const shot of shots){
  if(!shot||typeof shot!=='object'||typeof shot.id!=='string'||!shot.id.trim()||ids.has(shot.id))return fail('Fiche de plan invalide ou identifiant dupliqué.');
  ids.add(shot.id);
  if(shot.duration!==undefined&&(!Number.isFinite(Number(shot.duration))||Number(shot.duration)<.5||Number(shot.duration)>120))return fail('Durée de plan invalide.');
 }
 const assets=bundle.workshops.scene3dAssets===undefined?[]:bundle.workshops.scene3dAssets;
 if(!Array.isArray(assets))return fail('Inventaire des médias 3D invalide.');
 const assetIds=new Set();
 for(const asset of assets){
  if(!asset||typeof asset.id!=='string'||!asset.id.trim()||assetIds.has(asset.id))return fail('Identifiant de média 3D invalide ou dupliqué.');
  assetIds.add(asset.id);
 }
 const external=bundle.manifest.externalBinaryAssets;
 const embedded=Array.isArray(bundle.binaryAssets)?bundle.binaryAssets:[];
 const embeddedIds=new Set();
 for(const asset of embedded){if(!asset||typeof asset.id!=='string'||embeddedIds.has(asset.id)||!Number.isInteger(asset.byteLength)||asset.byteLength<1||typeof asset.base64!=='string')return fail('Média binaire embarqué invalide ou dupliqué.');embeddedIds.add(asset.id);}
 if(external.length!==assets.length||external.some((asset,index)=>{if(!asset||asset.id!==assets[index].id)return true;return embeddedIds.has(asset.id)?asset.included!==true||asset.storage!=='bundle':asset.included!==false||asset.storage!=='local-indexeddb';})||embeddedIds.size!==external.length||external.some(asset=>!embeddedIds.has(asset.id)))return fail('Manifeste des médias binaires incohérent ou média manquant.');
 return {valid:true,reason:''};
}
function restore(bundle,storage){
 const checked=validate(bundle);
 if(!checked.valid)throw new TypeError(checked.reason);
 if(!storage||typeof storage.getItem!=='function'||typeof storage.setItem!=='function')throw new TypeError('Stockage local indisponible.');
 const writes=[{key:'bozerNeuralProduction.v1',value:JSON.stringify(bundle.project)}];
 SOURCES.forEach(source=>{
  if(Object.prototype.hasOwnProperty.call(bundle.workshops,source.id)){
   const value=bundle.workshops[source.id];
   if(source.id==='scene3dAssets'&&!Array.isArray(value))throw new TypeError('Inventaire des médias 3D invalide.');
   writes.push({key:source.key,value:JSON.stringify(value)});
  }
 });
 const previous=writes.map(item=>({key:item.key,value:storage.getItem(item.key)}));
 try{writes.forEach(item=>storage.setItem(item.key,item.value));}
 catch(error){
  const rollbackFailures=[];
  for(let i=previous.length-1;i>=0;i--){
   try{
    if(previous[i].value===null){if(typeof storage.removeItem!=='function')throw new Error('removeItem indisponible');storage.removeItem(previous[i].key);}
    else storage.setItem(previous[i].key,previous[i].value);
   }catch(rollbackError){rollbackFailures.push(previous[i].key);}
  }
  const detail=error&&error.message?error.message:'écriture impossible';
  if(rollbackFailures.length)throw new Error('Restauration interrompue ('+detail+') et retour arrière incomplet pour : '+rollbackFailures.join(', '));
  throw new Error('Restauration annulée, données précédentes rétablies : '+detail);
 }
 return {restored:writes.length,externalAssets:bundle.manifest.externalBinaryAssets.length,unavailable:bundle.manifest.unavailable.slice()};
}
return {build,validate,restore};
});
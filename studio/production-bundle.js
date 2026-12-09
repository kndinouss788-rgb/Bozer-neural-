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
 if(!bundle||typeof bundle!=='object'||bundle.format!=='bozer-neural-production-bundle'||bundle.version!==1)return {valid:false,reason:'Format de bundle BOZER NEURAL inconnu.'};
 if(!bundle.project||!Array.isArray(bundle.project.shots)||!bundle.workshops||typeof bundle.workshops!=='object'||!bundle.manifest||!Array.isArray(bundle.manifest.included)||!Array.isArray(bundle.manifest.unavailable))return {valid:false,reason:'Archive incomplète ou mal formée.'};
 return {valid:true,reason:''};
}
return {build,validate};
});
'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const bundle=require('../production-bundle.js');
function storage(values){return{getItem:key=>Object.prototype.hasOwnProperty.call(values,key)?values[key]:null};}
const project={title:'Test',fps:24,shots:[{id:'s1',duration:5}]};
test('builds a versioned bundle with available workshop snapshots',()=>{
 const result=bundle.build(project,storage({'bozerNeuralScene3D.v1':'[]','bozerNeuralCompositor.v1':'{"layers":[]}'}),new Date('2026-12-09T00:00:00Z'));
 assert.equal(result.format,'bozer-neural-production-bundle');assert.deepEqual(result.manifest.included,['scene3d','compositor']);assert.equal(result.manifest.unavailable.includes('animation2d'),true);assert.equal(bundle.validate(result).valid,true);
});
test('records GLB assets as external instead of falsely embedding binary data',()=>{
 const result=bundle.build(project,storage({'bozerNeuralScene3D.assets.v1':'[{"id":"a1","name":"Aren.glb"}]'}),new Date(0));
 assert.deepEqual(result.manifest.externalBinaryAssets,[{id:'a1',name:'Aren.glb',storage:'local-indexeddb',included:false}]);
});
test('rejects a project without a shot list',()=>assert.throws(()=>bundle.build({title:'bad'},storage({})),/invalide/));
test('rejects unknown or incomplete bundles',()=>{
 assert.equal(bundle.validate({format:'other',version:1}).valid,false);
 assert.equal(bundle.validate({format:'bozer-neural-production-bundle',version:1,project:{shots:[]},workshops:{}}).valid,false);
});

test('restores project and workshop snapshots and reports external binaries',()=>{
 const values={};const store={getItem:key=>Object.prototype.hasOwnProperty.call(values,key)?values[key]:null,setItem:(key,value)=>{values[key]=value;},removeItem:key=>{delete values[key];}};
 const archive=bundle.build(project,storage({'bozerNeuralCompositor.v1':'{"layers":[1]}','bozerNeuralScene3D.assets.v1':'[{"id":"mesh"}]'}),new Date(0));
 const result=bundle.restore(archive,store);
 assert.equal(JSON.parse(values['bozerNeuralProduction.v1']).title,'Test');
 assert.deepEqual(JSON.parse(values['bozerNeuralCompositor.v1']),{layers:[1]});
 assert.equal(result.externalAssets,1);
});
test('rolls back local snapshots if a restore write fails',()=>{
 const values={'bozerNeuralProduction.v1':'{"title":"old","shots":[]}'};let calls=0;
 const store={getItem:key=>values[key]??null,setItem:(key,value)=>{calls++;if(calls===2)throw new Error('quota');values[key]=value;},removeItem:key=>{delete values[key];}};
 const archive=bundle.build(project,storage({'bozerNeuralCompositor.v1':'{"layers":[]}'}),new Date(0));
 assert.throws(()=>bundle.restore(archive,store),/Restauration annulée/);
 assert.deepEqual(JSON.parse(values['bozerNeuralProduction.v1']),{title:'old',shots:[]});
 assert.equal(values['bozerNeuralCompositor.v1'],undefined);
});
test('rejects invalid archives before changing storage',()=>{
 let writes=0;const store={getItem:()=>null,setItem:()=>{writes++;}};
 assert.throws(()=>bundle.restore({format:'bad'},store),/Format/);
 assert.equal(writes,0);
});

test('rejects inconsistent manifests and duplicated asset identifiers before restore',()=>{
 const archive=bundle.build(project,storage({'bozerNeuralScene3D.assets.v1':'[{"id":"asset-1"},{"id":"asset-1"}]'}),new Date(0));
 assert.equal(bundle.validate(archive).valid,false);
 const clean=bundle.build(project,storage({'bozerNeuralCompositor.v1':'{"layers":[]}'}),new Date(0));
 clean.manifest.included.push('scene3d');
 assert.equal(bundle.validate(clean).valid,false);
 let writes=0;const store={getItem:()=>null,setItem:()=>{writes++;},removeItem:()=>{}};
 assert.throws(()=>bundle.restore(clean,store),/Manifeste/);
 assert.equal(writes,0);
});
test('rejects duplicate shot IDs and out-of-range durations',()=>{
 const archive=bundle.build(project,storage({}),new Date(0));
 archive.project.shots.push({...archive.project.shots[0]});
 assert.equal(bundle.validate(archive).valid,false);
 archive.project.shots=[{id:'long',duration:121}];
 assert.equal(bundle.validate(archive).valid,false);
});

test('reports rollback failures instead of claiming a successful recovery',()=>{
 const values={'bozerNeuralProduction.v1':'{"title":"old","shots":[]}'};let calls=0;
 const store={getItem:key=>values[key]??null,setItem:(key,value)=>{calls++;if(calls===2)throw new Error('quota');if(calls===3)throw new Error('rollback denied');values[key]=value;},removeItem:key=>{delete values[key];}};
 const archive=bundle.build(project,storage({'bozerNeuralCompositor.v1':'{"layers":[]}'}),new Date(0));
 assert.throws(()=>bundle.restore(archive,store),/retour arrière incomplet.*bozerNeuralProduction\\.v1/);
});

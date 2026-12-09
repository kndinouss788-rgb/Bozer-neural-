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

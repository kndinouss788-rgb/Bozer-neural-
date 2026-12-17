'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const bridge=require('../production-binary-bridge.js');
const codec=require('../binary-asset-bundle.js');
test('exposes IndexedDB archive collection and restoration operations',()=>{
 assert.equal(typeof bridge.collect,'function');
 assert.equal(typeof bridge.restore,'function');
});
test('binary codec used by the bridge preserves GLB bytes and MIME metadata',()=>{
 const source=new Uint8Array([0,0,1,2,3,255]);
 const [packed]=codec.encodeAssetLibrary([{id:'aren',name:'Aren.glb',mimeType:'model/gltf-binary',buffer:source}]);
 const [restored]=codec.decodeAssetLibrary([packed]);
 assert.deepEqual([...new Uint8Array(restored.buffer)],[...source]);
 assert.equal(restored.mimeType,'model/gltf-binary');
});

'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const codec = require('../binary-asset-bundle.js');

test('round-trips binary bytes and metadata without loss', () => {
  const source = new Uint8Array([0, 1, 2, 127, 128, 254, 255]);
  const [packed] = codec.encodeAssetLibrary([{ id: 'aren', name: 'Aren.glb', mimeType: 'model/gltf-binary', buffer: source }]);
  const [restored] = codec.decodeAssetLibrary([packed]);
  assert.deepEqual(new Uint8Array(restored.buffer), source);
  assert.equal(restored.name, 'Aren.glb');
  assert.equal(restored.mimeType, 'model/gltf-binary');
});

test('rejects duplicate asset identifiers before archive creation', () => {
  const record = { id: 'same', buffer: new Uint8Array([1]) };
  assert.throws(() => codec.encodeAssetLibrary([record, record]), /dupliqué/);
});

test('rejects malformed base64 and byte-length tampering', () => {
  assert.throws(() => codec.decodeAsset({ id: 'x', base64: '%%%bad', byteLength: 3 }), /base64/);
  const [packed] = codec.encodeAssetLibrary([{ id: 'x', buffer: new Uint8Array([1, 2]) }]);
  packed.byteLength = 99;
  assert.throws(() => codec.decodeAsset(packed), /Intégrité/);
});

test('rejects empty, absent and oversized media', () => {
  assert.throws(() => codec.encodeAsset({ id: 'empty', buffer: new ArrayBuffer(0) }), /Taille/);
  assert.throws(() => codec.encodeAsset({ id: 'missing' }), /manquant/);
  assert.throws(() => codec.encodeAsset({ id: 'large', buffer: new ArrayBuffer(codec.MAX_ASSET_BYTES + 1) }), /150 Mo/);
});

test('preserves typed-array slices without leaking adjacent bytes', () => {
  const backing = new Uint8Array([9, 8, 1, 2, 3, 7]);
  const view = backing.subarray(2, 5);
  const [packed] = codec.encodeAssetLibrary([{ id: 'slice', buffer: view }]);
  const [restored] = codec.decodeAssetLibrary([packed]);
  assert.deepEqual([...new Uint8Array(restored.buffer)], [1, 2, 3]);
});

test('exposes the codec as a browser global without CommonJS', () => {
  const fs = require('node:fs');
  const vm = require('node:vm');
  const source = fs.readFileSync(require.resolve('../binary-asset-bundle.js'), 'utf8');
  const context = { window: {}, Uint8Array, ArrayBuffer, btoa: value => Buffer.from(value, 'binary').toString('base64'), atob: value => Buffer.from(value, 'base64').toString('binary') };
  vm.runInNewContext(source, context);
  assert.equal(typeof context.window.BozerBinaryAssetBundle.encodeAssetLibrary, 'function');
  const [packed] = context.window.BozerBinaryAssetBundle.encodeAssetLibrary([{ id: 'browser', buffer: new Uint8Array([4, 5, 6]) }]);
  assert.equal(packed.byteLength, 3);
});

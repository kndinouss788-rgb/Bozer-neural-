'use strict';

const assert = require('node:assert/strict');
const validate = require('../project-validation.js');

const valid = {
  format: 'bozer-neural-film-project', version: 1, title: 'Séquence 01', fps: 24,
  assets: [{ id: 'img-1', name: 'cité.webp', type: 'image', mime: 'image/webp', data: 'data:image/webp;base64,AAAA' }],
  clips: [{ id: 'clip-1', assetId: 'img-1', kind: 'image', track: 'v1', start: 0, duration: 5, sourceIn: 0, volume: 1, opacity: 1 }]
};

assert.equal(validate(valid).valid, true, 'a valid image project is accepted');
assert.equal(validate({ ...valid, clips: [{ ...valid.clips[0], assetId: 'missing' }] }).valid, false, 'missing media references are rejected');
assert.equal(validate({ ...valid, assets: [{ ...valid.assets[0], data: 'javascript:alert(1)' }] }).valid, false, 'non-data URLs are rejected');
assert.equal(validate({ ...valid, clips: [{ ...valid.clips[0], track: 'a1' }] }).valid, false, 'visual clips cannot target audio tracks');
assert.equal(validate({ ...valid, clips: [{ ...valid.clips[0], duration: Infinity }] }).valid, false, 'non-finite durations are rejected');
assert.equal(validate({ ...valid, assets: [{ ...valid.assets[0], id: 'img-1' }, { ...valid.assets[0] }] }).valid, false, 'duplicate media IDs are rejected');
assert.equal(validate(null).valid, false, 'empty payloads are rejected');
assert.equal(validate({ ...valid, clips: [{ ...valid.clips[0], track: undefined }] }).valid, false, 'missing track values are rejected without crashing');
console.log('Film project validation: 8 tests passed.');

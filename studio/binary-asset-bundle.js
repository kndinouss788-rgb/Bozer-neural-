(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.BozerBinaryAssetBundle = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
'use strict';

const MAX_ASSET_BYTES = 150 * 1024 * 1024;

function toBase64(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64');
  let binary = '';
  const chunk = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunk) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunk));
  }
  return btoa(binary);
}

function fromBase64(value) {
  if (typeof value !== 'string' || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) {
    throw new TypeError('Données binaires base64 invalides.');
  }
  if (typeof Buffer !== 'undefined') return new Uint8Array(Buffer.from(value, 'base64'));
  const binary = atob(value);
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

function encodeAsset(record) {
  if (!record || typeof record.id !== 'string' || !record.id.trim()) {
    throw new TypeError('Identifiant de média manquant.');
  }
  if (!record.buffer) throw new TypeError('Contenu binaire du média manquant.');
  const bytes = record.buffer instanceof ArrayBuffer
    ? new Uint8Array(record.buffer)
    : ArrayBuffer.isView(record.buffer)
      ? new Uint8Array(record.buffer.buffer, record.buffer.byteOffset, record.buffer.byteLength)
      : null;
  if (!bytes || bytes.byteLength === 0 || bytes.byteLength > MAX_ASSET_BYTES) {
    throw new RangeError('Taille du média invalide (limite : 150 Mo).');
  }
  return {
    id: record.id,
    name: typeof record.name === 'string' ? record.name : 'Média sans nom',
    mimeType: typeof record.mimeType === 'string' ? record.mimeType : 'application/octet-stream',
    byteLength: bytes.byteLength,
    base64: toBase64(bytes)
  };
}

function decodeAsset(asset) {
  if (!asset || typeof asset.id !== 'string' || !asset.id.trim()) {
    throw new TypeError('Média embarqué invalide.');
  }
  const bytes = fromBase64(asset.base64);
  if (!bytes.byteLength || bytes.byteLength !== asset.byteLength || bytes.byteLength > MAX_ASSET_BYTES) {
    throw new RangeError('Intégrité ou taille du média incorrecte.');
  }
  return {
    id: asset.id,
    name: typeof asset.name === 'string' ? asset.name : 'Média sans nom',
    mimeType: typeof asset.mimeType === 'string' ? asset.mimeType : 'application/octet-stream',
    buffer: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  };
}

function encodeAssetLibrary(records) {
  if (!Array.isArray(records)) throw new TypeError('Bibliothèque de médias invalide.');
  const ids = new Set();
  return records.map(record => {
    const encoded = encodeAsset(record);
    if (ids.has(encoded.id)) throw new TypeError('Identifiant de média dupliqué.');
    ids.add(encoded.id);
    return encoded;
  });
}

function decodeAssetLibrary(assets) {
  if (!Array.isArray(assets)) throw new TypeError('Bibliothèque embarquée invalide.');
  const ids = new Set();
  return assets.map(asset => {
    if (ids.has(asset?.id)) throw new TypeError('Identifiant de média dupliqué.');
    const decoded = decodeAsset(asset);
    ids.add(decoded.id);
    return decoded;
  });
}

return { encodeAsset, decodeAsset, encodeAssetLibrary, decodeAssetLibrary, MAX_ASSET_BYTES };
});

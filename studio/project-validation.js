'use strict';

(function (root) {
  const TRACKS = new Set(['v1', 'v2', 'a1', 'a2']);
  const TYPES = new Set(['image', 'video', 'audio']);
  const FPS = new Set([12, 24, 25, 30]);

  function validateFilmProject(payload) {
    const errors = [];
    const fail = (message) => errors.push(message);
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return { valid: false, errors: ['Projet invalide.'] };
    if (payload.format !== 'bozer-neural-film-project' || payload.version !== 1) fail('Version ou format de projet non reconnu.');
    if (typeof payload.title !== 'string' || payload.title.length > 100) fail('Titre de projet invalide.');
    if (!FPS.has(Number(payload.fps))) fail('Cadence d’images non prise en charge.');
    if (!Array.isArray(payload.assets) || payload.assets.length > 500) fail('Bibliothèque de médias invalide (500 maximum).');
    if (!Array.isArray(payload.clips) || payload.clips.length > 5000) fail('Timeline invalide (5 000 clips maximum).');
    if (errors.length) return { valid: false, errors };

    const assets = new Map();
    payload.assets.forEach((asset, index) => {
      if (!asset || typeof asset !== 'object' || typeof asset.id !== 'string' || !asset.id || assets.has(asset.id)) {
        fail('Identifiant de média invalide ou dupliqué à la ligne ' + (index + 1) + '.');
        return;
      }
      if (!TYPES.has(asset.type) || typeof asset.name !== 'string' || asset.name.length > 255) {
        fail('Métadonnées de média invalides : ' + asset.id + '.');
        return;
      }
      if (typeof asset.data !== 'string' || asset.data.length > 80 * 1024 * 1024) {
        fail('Données du média absentes ou trop volumineuses : ' + asset.id + '.');
        return;
      }
      const dataMatch = /^data:(image|video|audio)\/[a-z0-9.+-]+;base64,([A-Za-z0-9+/]*={0,2})$/i.exec(asset.data);
      if (!dataMatch || dataMatch[1].toLowerCase() !== asset.type || dataMatch[2].length % 4 !== 0) {
        fail('Encodage ou type MIME invalide : ' + asset.id + '.');
        return;
      }
      assets.set(asset.id, asset.type);
    });

    const clipIds = new Set();
    payload.clips.forEach((clip, index) => {
      const label = 'Clip ' + (index + 1);
      if (!clip || typeof clip !== 'object' || typeof clip.id !== 'string' || !clip.id || clipIds.has(clip.id)) {
        fail(label + ' : identifiant invalide ou dupliqué.');
        return;
      }
      clipIds.add(clip.id);
      if (!['image', 'video', 'audio', 'text'].includes(clip.kind)) fail(label + ' : type de clip invalide.');
      if (typeof clip.track !== 'string' || !TRACKS.has(clip.track)) fail(label + ' : piste invalide.');
      if (!Number.isFinite(Number(clip.start)) || Number(clip.start) < 0 || Number(clip.start) > 36000) fail(label + ' : position invalide.');
      if (!Number.isFinite(Number(clip.duration)) || Number(clip.duration) < 0.1 || Number(clip.duration) > 36000) fail(label + ' : durée invalide.');
      if (clip.kind === 'text') {
        if (clip.assetId !== null && clip.assetId !== undefined) fail(label + ' : un titre ne doit pas référencer un média.');
        if (typeof clip.track === 'string' && !clip.track.startsWith('v')) fail(label + ' : un titre doit être sur une piste vidéo.');
      } else {
        const assetType = assets.get(clip.assetId);
        if (!assetType || assetType !== clip.kind) fail(label + ' : média associé absent ou incompatible.');
        if (typeof clip.track === 'string' && clip.kind === 'audio' && !clip.track.startsWith('a')) fail(label + ' : audio sur une piste vidéo.');
        if (typeof clip.track === 'string' && clip.kind !== 'audio' && !clip.track.startsWith('v')) fail(label + ' : média visuel sur une piste audio.');
      }
      for (const key of ['sourceIn', 'volume', 'opacity', 'fadeIn', 'fadeOut']) {
        if (clip[key] !== undefined && !Number.isFinite(Number(clip[key]))) fail(label + ' : propriété ' + key + ' invalide.');
      }
      if (clip.volume !== undefined && (Number(clip.volume) < 0 || Number(clip.volume) > 2)) fail(label + ' : volume hors limites.');
      if (clip.opacity !== undefined && (Number(clip.opacity) < 0 || Number(clip.opacity) > 1)) fail(label + ' : opacité hors limites.');
      if (clip.sourceIn !== undefined && Number(clip.sourceIn) < 0) fail(label + ' : entrée source invalide.');
    });
    return { valid: errors.length === 0, errors };
  }

  root.BozerFilmProjectValidation = validateFilmProject;
  if (typeof module !== 'undefined' && module.exports) module.exports = validateFilmProject;
})(typeof globalThis !== 'undefined' ? globalThis : this);

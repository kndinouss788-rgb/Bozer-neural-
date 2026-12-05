'use strict';

(() => {
  const $ = (id) => document.getElementById(id);
  const DB_NAME = 'bozer-neural-film-v1';
  const DB_VERSION = 1;
  const PROJECT_ID = 'active';
  const TRACKS = ['v2', 'v1', 'a1', 'a2'];
  const TRACK_NAMES = { v2: 'Vidéo 2', v1: 'Vidéo 1', a1: 'Audio 1', a2: 'Audio 2' };
  const PX_PER_SECOND = 80;
  const state = {
    title: 'BOZER NEURAL — Séquence 01', assets: [], clips: [], selectedId: null,
    fps: 24, playhead: 0, playing: false, playOrigin: 0, zoom: 1,
    urls: new Map(), media: new Map(), audioBuffers: new Map(), audioContext: null,
    audioSources: [], db: null, saveTimer: null, recording: null, exportCancelled: false
  };
  const canvas = $('previewCanvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  let toastTimer = null;
  let rafId = 0;

  function toast(message) {
    const el = $('toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }
  function uid(prefix) { return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7); }
  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function formatTime(seconds) {
    const safe = Math.max(0, Number(seconds) || 0);
    const minutes = Math.floor(safe / 60);
    const secs = Math.floor(safe % 60);
    const centis = Math.floor((safe - Math.floor(safe)) * 100);
    return String(minutes).padStart(2, '0') + ':' + String(secs).padStart(2, '0') + '.' + String(centis).padStart(2, '0');
  }
  function durationOfProject() {
    return Math.max(5, ...state.clips.map((clip) => clip.start + clip.duration));
  }
  function selectedClip() { return state.clips.find((clip) => clip.id === state.selectedId) || null; }
  function assetFor(clip) { return state.assets.find((asset) => asset.id === clip.assetId) || null; }
  function dbOpen() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) return reject(new Error('IndexedDB non disponible'));
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('assets')) db.createObjectStore('assets', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('projects')) db.createObjectStore('projects', { keyPath: 'id' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Ouverture du stockage impossible'));
    });
  }
  function dbRequest(storeName, mode, action) {
    return new Promise((resolve, reject) => {
      const transaction = state.db.transaction(storeName, mode);
      const request = action(transaction.objectStore(storeName));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Stockage impossible'));
      transaction.onabort = () => reject(transaction.error || new Error('Transaction interrompue'));
    });
  }
  async function saveProject(showToast) {
    if (!state.db) return;
    const record = { id: PROJECT_ID, title: state.title, fps: state.fps, assets: state.assets.map(({ id, name, type, mime, size, duration, width, height }) => ({ id, name, type, mime, size, duration, width, height })), clips: state.clips, updatedAt: new Date().toISOString() };
    try {
      await dbRequest('projects', 'readwrite', (store) => store.put(record));
      $('saveState').textContent = '● Enregistré à ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      if (showToast) toast('Projet enregistré sur cet appareil.');
    } catch (error) {
      $('saveState').textContent = '● Sauvegarde impossible';
      toast('Stockage saturé ou indisponible. Exporte une copie du projet.');
    }
  }
  function scheduleSave() {
    clearTimeout(state.saveTimer);
    $('saveState').textContent = '● Enregistrement…';
    state.saveTimer = setTimeout(() => saveProject(false), 550);
  }
  function getAssetBlob(id) {
    return dbRequest('assets', 'readonly', (store) => store.get(id));
  }
  function clearAssetUrls() {
    state.urls.forEach((url) => URL.revokeObjectURL(url));
    state.urls.clear();
    state.media.clear();
    state.audioBuffers.clear();
  }
  async function hydrateAsset(meta) {
    const record = await getAssetBlob(meta.id);
    if (!record || !record.blob) return null;
    const url = URL.createObjectURL(record.blob);
    state.urls.set(meta.id, url);
    const asset = Object.assign({}, meta, { blob: record.blob, url });
    if (asset.type === 'image') {
      const image = new Image();
      image.src = url;
      await image.decode().catch(() => {});
      state.media.set(asset.id, image);
    } else if (asset.type === 'video') {
      const video = document.createElement('video');
      video.src = url;
      video.preload = 'auto';
      video.muted = true;
      video.playsInline = true;
      await new Promise((resolve) => {
        if (video.readyState >= 1) return resolve();
        video.addEventListener('loadedmetadata', resolve, { once: true });
        video.addEventListener('error', resolve, { once: true });
        setTimeout(resolve, 6000);
      });
      state.media.set(asset.id, video);
    }
    return asset;
  }
  async function restoreProject() {
    const record = await dbRequest('projects', 'readonly', (store) => store.get(PROJECT_ID));
    if (!record) {
      state.clips = [];
      state.assets = [];
      renderAll();
      drawFrame(0);
      return;
    }
    state.title = record.title || state.title;
    state.fps = Number(record.fps) || 24;
    state.clips = Array.isArray(record.clips) ? record.clips : [];
    state.assets = [];
    clearAssetUrls();
    for (const meta of (record.assets || [])) {
      const hydrated = await hydrateAsset(meta);
      if (hydrated) state.assets.push(hydrated);
    }
    $('projectTitle').value = state.title;
    $('fpsSelect').value = String(state.fps);
    renderAll();
    drawFrame(0);
  }
  async function readMediaMetadata(file, type, url) {
    if (type === 'image') {
      const image = new Image();
      image.src = url;
      await new Promise((resolve) => { image.onload = resolve; image.onerror = resolve; });
      return { duration: 5, width: image.naturalWidth || 0, height: image.naturalHeight || 0 };
    }
    const media = document.createElement(type === 'video' ? 'video' : 'audio');
    media.preload = 'metadata';
    media.src = url;
    return new Promise((resolve) => {
      const done = () => {
        resolve({
          duration: Number.isFinite(media.duration) ? Math.max(.1, media.duration) : 5,
          width: media.videoWidth || 0, height: media.videoHeight || 0
        });
        media.removeAttribute('src');
        media.load();
      };
      media.addEventListener('loadedmetadata', done, { once: true });
      media.addEventListener('error', done, { once: true });
      setTimeout(done, 8000);
    });
  }
  async function importOne(file) {
    let type = file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : file.type.startsWith('audio/') ? 'audio' : null;
    if (!type) { toast('Format non reconnu : ' + file.name); return; }
    const id = uid('asset');
    const url = URL.createObjectURL(file);
    const metadata = await readMediaMetadata(file, type, url);
    URL.revokeObjectURL(url);
    const meta = { id, name: file.name, type, mime: file.type || 'application/octet-stream', size: file.size, duration: metadata.duration, width: metadata.width, height: metadata.height };
    try {
      await dbRequest('assets', 'readwrite', (store) => store.put({ id, blob: file }));
      state.assets.push(meta);
      const hydrated = await hydrateAsset(meta);
      if (hydrated) {
        state.assets[state.assets.length - 1] = hydrated;
        addAssetClip(hydrated, type === 'audio' ? 'a1' : 'v1');
      }
      scheduleSave();
      renderAssets();
    } catch (error) {
      URL.revokeObjectURL(url);
      toast('Impossible de conserver ce fichier. Vérifie l’espace de stockage.');
    }
  }
  function nextStart() { return state.clips.length ? Math.max(...state.clips.map((clip) => clip.start + clip.duration)) : 0; }
  function addAssetClip(asset, track) {
    const isAudio = asset.type === 'audio';
    const clip = {
      id: uid('clip'), assetId: asset.id, kind: asset.type, label: asset.name,
      track: track || (isAudio ? 'a1' : 'v1'), start: nextStart(),
      sourceIn: 0, duration: Math.max(.2, Number(asset.duration) || 4),
      volume: 1, opacity: 1, fadeIn: 0, fadeOut: 0, color: '#ffffff', fontSize: 72, textY: 72, text: ''
    };
    state.clips.push(clip);
    state.selectedId = clip.id;
    state.playhead = clip.start;
    renderAll();
    scheduleSave();
  }
  function addTitle() {
    const text = window.prompt('Texte à afficher dans le film :', 'Une nouvelle histoire commence…');
    if (text === null || !text.trim()) return;
    const clip = {
      id: uid('clip'), assetId: null, kind: 'text', label: text.trim().slice(0, 160),
      text: text.trim().slice(0, 500), track: 'v2', start: nextStart(),
      sourceIn: 0, duration: 4, volume: 1, opacity: 1, fadeIn: .35, fadeOut: .35,
      color: '#ffffff', fontSize: 72, textY: 72
    };
    state.clips.push(clip);
    state.selectedId = clip.id;
    renderAll();
    scheduleSave();
  }
  function renderAssets() {
    const list = $('assetList');
    list.replaceChildren();
    $('assetCount').textContent = String(state.assets.length);
    if (!state.assets.length) {
      const empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = 'Aucun média importé.';
      list.append(empty);
      return;
    }
    state.assets.forEach((asset) => {
      const item = document.createElement('div');
      item.className = 'asset-item';
      item.draggable = true;
      item.dataset.assetId = asset.id;
      const thumb = document.createElement('div');
      thumb.className = 'asset-thumb';
      if (asset.type === 'image') {
        const image = document.createElement('img');
        image.src = state.urls.get(asset.id) || '';
        image.alt = '';
        thumb.append(image);
      } else thumb.textContent = asset.type === 'video' ? '▶' : '♫';
      const info = document.createElement('div');
      info.className = 'asset-info';
      const name = document.createElement('strong');
      name.textContent = asset.name;
      const detail = document.createElement('small');
      detail.textContent = asset.type.toUpperCase() + ' · ' + (asset.duration ? asset.duration.toFixed(1) + ' s' : formatBytes(asset.size));
      info.append(name, detail);
      const add = document.createElement('button');
      add.className = 'asset-add';
      add.type = 'button';
      add.textContent = '+';
      add.title = 'Ajouter à la timeline';
      add.addEventListener('click', () => addAssetClip(asset, asset.type === 'audio' ? 'a1' : 'v1'));
      item.addEventListener('dragstart', (event) => event.dataTransfer.setData('text/bozer-asset', asset.id));
      item.append(thumb, info, add);
      list.append(item);
    });
  }
  function formatBytes(bytes) {
    if (!bytes) return 'fichier';
    const mb = bytes / (1024 * 1024);
    return mb >= 1 ? mb.toFixed(1) + ' Mo' : Math.max(1, Math.round(bytes / 1024)) + ' Ko';
  }
  function renderTimeline() {
    const total = durationOfProject();
    const width = Math.max(1000, Math.ceil((total + 3) * PX_PER_SECOND * state.zoom));
    $('timelineCanvas').style.width = (130 + width) + 'px';
    $('timelineCanvas').style.minWidth = (130 + width) + 'px';
    $('ruler').style.width = width + 'px';
    $('ruler').replaceChildren();
    const step = state.zoom < .8 ? 10 : 5;
    for (let t = 0; t <= total + 3; t += step) {
      const label = document.createElement('span');
      label.style.left = (t * PX_PER_SECOND * state.zoom) + 'px';
      label.textContent = formatTime(t);
      $('ruler').append(label);
    }
    TRACKS.forEach((track) => {
      const container = $('track-' + track);
      container.replaceChildren();
      container.style.width = width + 'px';
      container.ondragover = (event) => event.preventDefault();
      container.ondrop = (event) => {
        event.preventDefault();
        const id = event.dataTransfer.getData('text/bozer-asset');
        const asset = state.assets.find((item) => item.id === id);
        if (!asset) return;
        const x = event.clientX - container.getBoundingClientRect().left + $('timelineScroll').scrollLeft;
        let targetTrack = track;
        if (asset.type === 'audio' && targetTrack.startsWith('v')) targetTrack = 'a1';
        if (asset.type !== 'audio' && targetTrack.startsWith('a')) targetTrack = 'v1';
        const clip = {
          id: uid('clip'), assetId: asset.id, kind: asset.type, label: asset.name,
          track: targetTrack, start: Math.max(0, x / (PX_PER_SECOND * state.zoom)),
          sourceIn: 0, duration: Math.max(.2, Number(asset.duration) || 4),
          volume: 1, opacity: 1, fadeIn: 0, fadeOut: 0, color: '#ffffff', fontSize: 72, textY: 72, text: ''
        };
        state.clips.push(clip);
        state.selectedId = clip.id;
        renderAll();
        scheduleSave();
      };
      state.clips.filter((clip) => clip.track === track).forEach((clip) => {
        const element = document.createElement('div');
        element.className = 'clip ' + (clip.kind === 'audio' ? 'audio' : clip.kind === 'text' ? 'text' : clip.kind === 'image' ? 'image' : 'video');
        if (clip.id === state.selectedId) element.classList.add('selected');
        element.style.left = (clip.start * PX_PER_SECOND * state.zoom) + 'px';
        element.style.width = Math.max(22, clip.duration * PX_PER_SECOND * state.zoom) + 'px';
        element.textContent = clip.label || clip.kind;
        element.title = clip.label + ' · ' + clip.duration.toFixed(2) + ' s';
        element.addEventListener('pointerdown', (event) => beginDragClip(event, clip.id, element));
        element.addEventListener('click', (event) => {
          event.stopPropagation();
          state.selectedId = clip.id;
          renderAll();
        });
        container.append(element);
      });
      container.onpointerdown = (event) => {
        if (event.target !== container) return;
        const rect = container.getBoundingClientRect();
        setPlayhead(Math.max(0, (event.clientX - rect.left) / (PX_PER_SECOND * state.zoom)));
      };
    });
    $('playhead').style.left = (130 + state.playhead * PX_PER_SECOND * state.zoom) + 'px';
    $('timelineLength').textContent = total.toFixed(1) + ' s';
  }
  function beginDragClip(event, id, element) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    state.selectedId = id;
    const clip = selectedClip();
    const startX = event.clientX;
    const original = clip.start;
    element.classList.add('dragging');
    const move = (moveEvent) => {
      clip.start = Math.max(0, original + (moveEvent.clientX - startX) / (PX_PER_SECOND * state.zoom));
      $('playhead').style.left = (130 + state.playhead * PX_PER_SECOND * state.zoom) + 'px';
      element.style.left = (clip.start * PX_PER_SECOND * state.zoom) + 'px';
    };
    const up = () => {
      element.classList.remove('dragging');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      renderAll();
      scheduleSave();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up, { once: true });
    renderInspector();
  }
  function renderInspector() {
    const clip = selectedClip();
    $('inspectorEmpty').hidden = !!clip;
    $('clipInspector').hidden = !clip;
    $('deleteClipBtn').disabled = !clip;
    if (!clip) return;
    $('clipLabel').value = clip.label || '';
    $('clipStart').value = clip.start.toFixed(2);
    $('clipDuration').value = clip.duration.toFixed(2);
    $('clipSourceIn').value = clip.sourceIn.toFixed(2);
    $('clipTrack').value = clip.track;
    $('clipVolume').value = String(clip.volume ?? 1);
    $('volumeValue').textContent = Math.round((clip.volume ?? 1) * 100) + ' %';
    $('clipOpacity').value = String(clip.opacity ?? 1);
    $('opacityValue').textContent = Math.round((clip.opacity ?? 1) * 100) + ' %';
    $('clipFadeIn').value = String(clip.fadeIn ?? 0);
    $('clipFadeOut').value = String(clip.fadeOut ?? 0);
    $('clipColor').value = clip.color || '#ffffff';
    $('clipFontSize').value = String(clip.fontSize || 72);
    $('clipTextY').value = String(clip.textY || 72);
    $('textYValue').textContent = (clip.textY || 72) + ' %';
    $('clipVolume').disabled = clip.kind === 'image' || clip.kind === 'text';
    $('clipOpacity').disabled = clip.kind === 'audio';
    $('clipColor').disabled = clip.kind !== 'text';
    $('clipFontSize').disabled = clip.kind !== 'text';
    $('clipTextY').disabled = clip.kind !== 'text';
    $('clipSourceIn').disabled = clip.kind === 'image' || clip.kind === 'text';
  }
  function renderAll() {
    $('projectTitle').value = state.title;
    renderAssets();
    renderTimeline();
    renderInspector();
    $('playheadRange').max = String(durationOfProject());
    $('playheadRange').value = String(Math.min(state.playhead, durationOfProject()));
    $('durationReadout').textContent = formatTime(durationOfProject());
    $('timeReadout').textContent = formatTime(state.playhead);
    $('fpsSelect').value = String(state.fps);
  }
  function wrapText(text, maxWidth, fontSize) {
    const words = String(text || '').split(/\s+/);
    const lines = [];
    let line = '';
    words.forEach((word) => {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else line = test;
    });
    if (line) lines.push(line);
    return lines;
  }
  function drawImageFit(image, opacity) {
    if (!image || !image.width && !image.videoWidth) return;
    const width = image.videoWidth || image.naturalWidth || image.width;
    const height = image.videoHeight || image.naturalHeight || image.height;
    if (!width || !height) return;
    const scale = Math.min(canvas.width / width, canvas.height / height);
    const w = width * scale, h = height * scale;
    ctx.globalAlpha = opacity;
    ctx.drawImage(image, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    ctx.globalAlpha = 1;
  }
  function drawFrame(time) {
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#111a20';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const visual = state.clips.filter((clip) => (clip.track === 'v1' || clip.track === 'v2') && time >= clip.start && time < clip.start + clip.duration)
      .sort((a, b) => a.track.localeCompare(b.track));
    if (!visual.length) {
      ctx.fillStyle = '#dce7e8';
      ctx.textAlign = 'center';
      ctx.font = '600 54px system-ui,sans-serif';
      ctx.fillText('BOZER NEURAL', canvas.width / 2, canvas.height / 2 - 15);
      ctx.fillStyle = '#92a5a8';
      ctx.font = '24px system-ui,sans-serif';
      ctx.fillText('Studio de création animée', canvas.width / 2, canvas.height / 2 + 35);
    }
    visual.forEach((clip) => {
      const local = time - clip.start;
      const asset = assetFor(clip);
      let alpha = Math.max(0, Math.min(1, clip.opacity ?? 1));
      if (clip.fadeIn > 0) alpha *= Math.min(1, local / clip.fadeIn);
      if (clip.fadeOut > 0) alpha *= Math.min(1, (clip.duration - local) / clip.fadeOut);
      if (clip.kind === 'text') {
        ctx.globalAlpha = alpha;
        const fontSize = Math.max(12, Number(clip.fontSize) || 72);
        ctx.fillStyle = clip.color || '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '700 ' + fontSize + 'px system-ui,sans-serif';
        const lines = wrapText(clip.text || clip.label, canvas.width * .82, fontSize);
        const lineHeight = fontSize * 1.2;
        const startY = canvas.height * ((Number(clip.textY) || 72) / 100) - ((lines.length - 1) * lineHeight / 2);
        lines.forEach((line, index) => ctx.fillText(line, canvas.width / 2, startY + index * lineHeight, canvas.width * .9));
        ctx.globalAlpha = 1;
      } else if (asset && asset.type === 'image') {
        drawImageFit(state.media.get(asset.id), alpha);
      } else if (asset && asset.type === 'video') {
        const video = state.media.get(asset.id);
        if (video && video.readyState >= 2) {
          const desired = (Number(clip.sourceIn) || 0) + local;
          if (Math.abs(video.currentTime - desired) > (state.playing ? .18 : .05)) {
            try { video.currentTime = Math.min(Math.max(0, desired), Math.max(0, video.duration - .04)); } catch (error) {}
          }
          if (state.playing && video.paused) video.play().catch(() => {});
          if (!state.playing && !video.paused) video.pause();
          drawImageFit(video, alpha);
        }
      }
    });
    ctx.restore();
    $('playhead').style.left = (130 + time * PX_PER_SECOND * state.zoom) + 'px';
    $('timeReadout').textContent = formatTime(time);
  }
  function setPlayhead(time) {
    state.playhead = Math.max(0, Math.min(durationOfProject(), Number(time) || 0));
    if (state.playing) state.playOrigin = performance.now() - state.playhead * 1000;
    $('playheadRange').value = String(state.playhead);
    drawFrame(state.playhead);
  }
  async function decodeAudioAsset(asset, audioContext) {
    if (state.audioBuffers.has(asset.id)) return state.audioBuffers.get(asset.id);
    const buffer = await audioContext.decodeAudioData(await asset.blob.arrayBuffer());
    state.audioBuffers.set(asset.id, buffer);
    return buffer;
  }
  async function schedulePreviewAudio() {
    const audioClips = state.clips.filter((clip) => clip.kind === 'audio' && (clip.track === 'a1' || clip.track === 'a2'));
    if (!audioClips.length) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return toast('Web Audio n’est pas disponible dans ce navigateur.');
    state.audioContext = new AudioCtx();
    await state.audioContext.resume();
    for (const clip of audioClips) {
      const asset = assetFor(clip);
      if (!asset) continue;
      try {
        const buffer = await decodeAudioAsset(asset, state.audioContext);
        const elapsed = Math.max(0, state.playhead - clip.start);
        const offset = (Number(clip.sourceIn) || 0) + elapsed;
        const remaining = Math.min(clip.duration - elapsed, buffer.duration - offset);
        if (remaining <= .02 || clip.start + clip.duration <= state.playhead) continue;
        const source = state.audioContext.createBufferSource();
        const gain = state.audioContext.createGain();
        source.buffer = buffer;
        gain.gain.value = Number(clip.volume) || 0;
        source.connect(gain).connect(state.audioContext.destination);
        const when = state.audioContext.currentTime + Math.max(0, clip.start - state.playhead);
        source.start(when, offset, remaining);
        state.audioSources.push(source);
      } catch (error) {
        toast('Audio illisible : ' + asset.name);
      }
    }
  }
  async function stopAudio() {
    state.audioSources.forEach((source) => { try { source.stop(); } catch (error) {} });
    state.audioSources = [];
    if (state.audioContext) {
      try { await state.audioContext.close(); } catch (error) {}
      state.audioContext = null;
    }
  }
  async function play() {
    if (state.playing) return;
    if (state.playhead >= durationOfProject()) state.playhead = 0;
    state.playing = true;
    state.playOrigin = performance.now() - state.playhead * 1000;
    $('playBtn').textContent = 'Ⅱ';
    await schedulePreviewAudio();
    const tick = () => {
      if (!state.playing) return;
      const time = (performance.now() - state.playOrigin) / 1000;
      state.playhead = time;
      drawFrame(time);
      $('playheadRange').value = String(Math.min(time, durationOfProject()));
      if (time >= durationOfProject()) return stop();
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  }
  async function stop() {
    state.playing = false;
    cancelAnimationFrame(rafId);
    $('playBtn').textContent = '▶';
    state.media.forEach((media) => { if (media && media.tagName === 'VIDEO') media.pause(); });
    await stopAudio();
    drawFrame(state.playhead);
  }
  function removeSelectedClip() {
    const index = state.clips.findIndex((clip) => clip.id === state.selectedId);
    if (index < 0) return;
    state.clips.splice(index, 1);
    state.selectedId = null;
    renderAll();
    drawFrame(state.playhead);
    scheduleSave();
  }
  function splitSelectedClip() {
    const clip = selectedClip();
    if (!clip) return toast('Sélectionne d’abord un clip.');
    const splitAt = state.playhead - clip.start;
    if (splitAt < .08 || splitAt > clip.duration - .08) return toast('Place le curseur à l’intérieur du clip.');
    const second = clone(clip);
    second.id = uid('clip');
    second.start = state.playhead;
    second.duration = clip.duration - splitAt;
    second.sourceIn = (Number(clip.sourceIn) || 0) + splitAt;
    clip.duration = splitAt;
    state.clips.push(second);
    state.selectedId = second.id;
    renderAll();
    scheduleSave();
  }
  function applyInspector(event) {
    event.preventDefault();
    const clip = selectedClip();
    if (!clip) return;
    clip.label = $('clipLabel').value.trim() || clip.kind;
    if (clip.kind === 'text') clip.text = clip.label;
    clip.start = Math.max(0, Number($('clipStart').value) || 0);
    clip.duration = Math.max(.1, Number($('clipDuration').value) || .1);
    clip.sourceIn = Math.max(0, Number($('clipSourceIn').value) || 0);
    clip.track = $('clipTrack').value;
    if (clip.kind === 'audio') clip.track = clip.track.startsWith('a') ? clip.track : 'a1';
    if (clip.kind !== 'audio') clip.track = clip.track.startsWith('v') ? clip.track : 'v1';
    clip.volume = Math.max(0, Math.min(2, Number($('clipVolume').value) || 0));
    clip.opacity = Math.max(0, Math.min(1, Number($('clipOpacity').value) || 0));
    clip.fadeIn = Math.max(0, Number($('clipFadeIn').value) || 0);
    clip.fadeOut = Math.max(0, Number($('clipFadeOut').value) || 0);
    clip.color = $('clipColor').value;
    clip.fontSize = Math.max(12, Math.min(180, Number($('clipFontSize').value) || 72));
    clip.textY = Math.max(10, Math.min(90, Number($('clipTextY').value) || 72));
    renderAll();
    drawFrame(state.playhead);
    scheduleSave();
    toast('Paramètres du clip appliqués.');
  }
  function dataUrlFromBlob(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }
  async function exportProject() {
    try {
      const assets = [];
      for (const asset of state.assets) {
        const record = await getAssetBlob(asset.id);
        if (!record || !record.blob) continue;
        const meta = { id: asset.id, name: asset.name, type: asset.type, mime: asset.mime, size: asset.size, duration: asset.duration, width: asset.width, height: asset.height, data: await dataUrlFromBlob(record.blob) };
        assets.push(meta);
      }
      const payload = { format: 'bozer-neural-film-project', version: 1, title: state.title, fps: state.fps, clips: state.clips, assets };
      downloadBlob(new Blob([JSON.stringify(payload)], { type: 'application/json' }), 'bozer-neural-film-project.json');
      toast('Copie complète du projet exportée.');
    } catch (error) {
      toast('Export du projet impossible : ' + error.message);
    }
  }
  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2500);
  }
  async function importProjectFile(file) {
    try {
      const payload = JSON.parse(await file.text());
      const validation = window.BozerFilmProjectValidation(payload);
      if (!validation.valid) throw new Error(validation.errors.slice(0, 3).join(' '));

      // Decode every asset before touching the current project or IndexedDB.
      const staged = [];
      for (const entry of payload.assets) {
        const response = await fetch(entry.data);
        if (!response.ok) throw new Error('Lecture du média impossible : ' + entry.name);
        const blob = await response.blob();
        if (!blob.size) throw new Error('Média vide ou illisible : ' + entry.name);
        const mime = String(entry.mime || '').toLowerCase();
        if (mime && blob.type && mime !== blob.type.toLowerCase()) {
          throw new Error('Type MIME incohérent : ' + entry.name);
        }
        staged.push({
          meta: { id: entry.id, name: entry.name, type: entry.type, mime: entry.mime, size: blob.size, duration: entry.duration, width: entry.width, height: entry.height },
          blob
        });
      }

      // Commit assets and project record together: either all writes succeed or none do.
      await new Promise((resolve, reject) => {
        const tx = state.db.transaction(['assets', 'projects'], 'readwrite');
        const assetStore = tx.objectStore('assets');
        staged.forEach((item) => assetStore.put({ id: item.meta.id, blob: item.blob }));
        tx.objectStore('projects').put({
          id: PROJECT_ID, title: payload.title, fps: Number(payload.fps),
          assets: staged.map((item) => item.meta), clips: payload.clips,
          updatedAt: new Date().toISOString()
        });
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error || new Error('Écriture du projet impossible'));
        tx.onabort = () => reject(tx.error || new Error('Import annulé par le stockage'));
      });

      clearAssetUrls();
      const hydratedAssets = [];
      for (const item of staged) {
        const hydrated = await hydrateAsset(item.meta);
        if (hydrated) hydratedAssets.push(hydrated);
      }
      state.assets = hydratedAssets;
      state.title = payload.title;
      state.fps = Number(payload.fps);
      state.clips = payload.clips;
      state.selectedId = null;
      state.playhead = 0;
      renderAll();
      drawFrame(0);
      toast('Projet importé avec ses médias.');
    } catch (error) {
      toast('Import impossible : ' + error.message + '. Le projet ouvert a été conservé.');
    }
  }
  async function recordVoice() {
    if (state.recording) {
      state.recording.stop();
      $('recordBtn').textContent = '● Enregistrer une voix';
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
      toast('L’enregistrement micro n’est pas pris en charge ici. Essaie un navigateur récent en HTTPS.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [];
      const recorder = new MediaRecorder(stream);
      state.recording = recorder;
      recorder.ondataavailable = (event) => { if (event.data && event.data.size) chunks.push(event.data); };
      recorder.onstop = async () => {
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        stream.getTracks().forEach((track) => track.stop());
        state.recording = null;
        if (blob.size) {
          const extension = (recorder.mimeType || '').includes('ogg') ? 'ogg' : 'webm';
          const file = new File([blob], 'Voix-enregistree.' + extension, { type: blob.type });
          await importOne(file);
          toast('Prise de voix ajoutée à la piste Audio 1.');
        }
      };
      recorder.start();
      $('recordBtn').textContent = '■ Terminer l’enregistrement';
      toast('Enregistrement en cours. Appuie sur le bouton pour terminer.');
    } catch (error) {
      toast('Accès au microphone refusé ou indisponible.');
    }
  }
  async function exportVideo() {
    if (!window.MediaRecorder || !canvas.captureStream) return toast('Export vidéo non pris en charge par ce navigateur.');
    const total = durationOfProject();
    if (total > 900) return toast('Séquence trop longue pour un export navigateur (limite de sécurité : 15 minutes).');
    state.exportCancelled = false;
    $('renderOverlay').hidden = false;
    $('renderProgress').textContent = 'Préparation des sons et de la vidéo…';
    $('renderProgressBar').style.width = '0%';
    const oldPlayhead = state.playhead;
    await stop();
    let audioContext = null;
    let recorder = null;
    let stream = null;
    let raf = 0;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const audioClips = state.clips.filter((clip) => clip.kind === 'audio' && (clip.track === 'a1' || clip.track === 'a2'));
      let destination = null;
      if (AudioCtx) {
        audioContext = new AudioCtx();
        await audioContext.resume();
        destination = audioContext.createMediaStreamDestination();
        for (const clip of audioClips) {
          const asset = assetFor(clip);
          if (!asset) continue;
          const buffer = await decodeAudioAsset(asset, audioContext);
          const offset = Math.max(0, Number(clip.sourceIn) || 0);
          const length = Math.min(clip.duration, buffer.duration - offset);
          if (length <= .02) continue;
          const source = audioContext.createBufferSource();
          const gain = audioContext.createGain();
          source.buffer = buffer;
          gain.gain.value = Math.max(0, Math.min(2, Number(clip.volume) || 0));
          source.connect(gain).connect(destination);
          const clipStart = audioContext.currentTime + Math.max(0, clip.start);
          window.BozerFilmAudioEnvelope.schedule(gain.gain, clip, clipStart, length);
          source.start(clipStart, offset, length);
        }
      }
      stream = canvas.captureStream(state.fps);
      if (destination) destination.stream.getAudioTracks().forEach((track) => stream.addTrack(track));
      const mimeTypes = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
      const mime = mimeTypes.find((type) => MediaRecorder.isTypeSupported(type));
      recorder = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 6000000 } : undefined);
      const chunks = [];
      const finished = new Promise((resolve, reject) => {
        recorder.ondataavailable = (event) => { if (event.data && event.data.size) chunks.push(event.data); };
        recorder.onerror = (event) => reject(event.error || new Error('Erreur MediaRecorder'));
        recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || 'video/webm' }));
      });
      state.playing = true;
      const start = performance.now();
      recorder.start(500);
      await new Promise((resolve) => {
        const render = () => {
          if (state.exportCancelled) {
            if (recorder.state !== 'inactive') recorder.stop();
            return resolve();
          }
          const time = (performance.now() - start) / 1000;
          drawFrame(Math.min(total, time));
          const pct = Math.min(100, Math.round(time / total * 100));
          $('renderProgress').textContent = 'Rendu en temps réel : ' + formatTime(Math.min(total, time)) + ' / ' + formatTime(total);
          $('renderProgressBar').style.width = pct + '%';
          if (time >= total) {
            if (recorder.state !== 'inactive') recorder.stop();
            return resolve();
          }
          raf = requestAnimationFrame(render);
        };
        raf = requestAnimationFrame(render);
      });
      cancelAnimationFrame(raf);
      const blob = await finished;
      if (!state.exportCancelled && blob.size) {
        downloadBlob(blob, 'bozer-neural-film.webm');
        toast('Vidéo WebM exportée. Vérifie le fichier avant de le partager.');
      } else toast('Export annulé.');
    } catch (error) {
      toast('Export interrompu : ' + error.message);
    } finally {
      cancelAnimationFrame(raf);
      if (recorder && recorder.state !== 'inactive') recorder.stop();
      if (stream) stream.getTracks().forEach((track) => track.stop());
      if (audioContext) { try { await audioContext.close(); } catch (error) {} }
      state.playing = false;
      $('renderOverlay').hidden = true;
      state.playhead = oldPlayhead;
      drawFrame(oldPlayhead);
      renderAll();
    }
  }
  function wire() {
    $('importVisualBtn').addEventListener('click', () => $('visualInput').click());
    $('importAudioBtn').addEventListener('click', () => $('audioInput').click());
    $('visualInput').addEventListener('change', async (event) => { for (const file of event.target.files) await importOne(file); event.target.value = ''; });
    $('audioInput').addEventListener('change', async (event) => { for (const file of event.target.files) await importOne(file); event.target.value = ''; });
    $('addTitleBtn').addEventListener('click', addTitle);
    $('addOverlayBtn').addEventListener('click', addTitle);
    $('recordBtn').addEventListener('click', recordVoice);
    $('projectTitle').addEventListener('input', () => { state.title = $('projectTitle').value; scheduleSave(); });
    $('saveProjectBtn').addEventListener('click', () => saveProject(true));
    $('exportProjectBtn').addEventListener('click', exportProject);
    $('importProjectBtn').addEventListener('click', () => $('projectInput').click());
    $('projectInput').addEventListener('change', async (event) => { const file = event.target.files && event.target.files[0]; if (file) await importProjectFile(file); event.target.value = ''; });
    $('clipInspector').addEventListener('submit', applyInspector);
    $('clipVolume').addEventListener('input', () => $('volumeValue').textContent = Math.round(Number($('clipVolume').value) * 100) + ' %');
    $('clipOpacity').addEventListener('input', () => $('opacityValue').textContent = Math.round(Number($('clipOpacity').value) * 100) + ' %');
    $('clipTextY').addEventListener('input', () => $('textYValue').textContent = $('clipTextY').value + ' %');
    $('deleteClipBtn').addEventListener('click', removeSelectedClip);
    $('splitBtn').addEventListener('click', splitSelectedClip);
    $('playBtn').addEventListener('click', play);
    $('stopBtn').addEventListener('click', stop);
    $('toStartBtn').addEventListener('click', () => { stop(); setPlayhead(0); });
    $('playheadRange').addEventListener('input', (event) => setPlayhead(Number(event.target.value)));
    $('fpsSelect').addEventListener('change', () => { state.fps = Number($('fpsSelect').value) || 24; scheduleSave(); });
    $('zoomInBtn').addEventListener('click', () => { state.zoom = Math.min(2.5, state.zoom + .2); renderTimeline(); });
    $('zoomOutBtn').addEventListener('click', () => { state.zoom = Math.max(.5, state.zoom - .2); renderTimeline(); });
    $('renderBtn').addEventListener('click', exportVideo);
    $('cancelRenderBtn').addEventListener('click', () => { state.exportCancelled = true; });
    window.addEventListener('beforeunload', () => {
      state.urls.forEach((url) => URL.revokeObjectURL(url));
      if (state.recording) state.recording.stop();
    });
  }
  async function init() {
    try {
      state.db = await dbOpen();
      await restoreProject();
      wire();
      drawFrame(0);
    } catch (error) {
      toast('Stockage local non disponible. Ouvre le studio depuis un site HTTPS.');
      $('saveState').textContent = '● Stockage indisponible';
      wire();
      drawFrame(0);
    }
  }
  init();
})();
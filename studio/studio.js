'use strict';

(() => {
  const WIDTH = 1280;
  const HEIGHT = 720;
  const STORAGE_KEY = 'bozerNeuralAnimationStudio.v1';
  const MAX_FRAMES = 300;
  const $ = (id) => document.getElementById(id);
  const clone = (value) => JSON.parse(JSON.stringify(value));

  const ui = {
    projectTitle: $('projectTitle'), saveStatus: $('saveStatus'), undo: $('undoBtn'), redo: $('redoBtn'),
    play: $('playBtn'), modeTabs: document.querySelectorAll('[data-mode]'), drawView: $('drawView'),
    storyView: $('storyView'), tools: document.querySelectorAll('[data-tool]'), color: $('colorPicker'),
    size: $('sizeSlider'), sizeValue: $('sizeValue'), clear: $('clearFrameBtn'),
    onionToggle: $('onionToggle'), onionStrength: $('onionStrength'), zoom: $('zoomSlider'),
    zoomValue: $('zoomValue'), stage: $('stage'), artCanvas: $('artCanvas'), onionCanvas: $('onionCanvas'),
    framesList: $('framesList'), storyGrid: $('storyboardGrid'), frameCount: $('frameCount'),
    canvasHeading: $('canvasHeading'), toolHint: $('toolHint'), fps: $('fpsSelect'),
    previous: $('previousFrameBtn'), next: $('nextFrameBtn'), add: $('addFrameBtn'),
    storyAdd: $('storyAddFrameBtn'), duplicate: $('duplicateFrameBtn'), remove: $('deleteFrameBtn'),
    frameNumber: $('inspectorFrameNumber'), shotName: $('shotName'), shotNotes: $('shotNotes'),
    exportProject: $('exportProjectBtn'), importProject: $('importProjectBtn'),
    importFile: $('importProjectFile'), exportPng: $('exportPngBtn'),
    exportSheet: $('exportSheetBtn'), exportVideo: $('exportVideoBtn'), exportResolution: $('exportResolution'), toast: $('toast'),
    layerList: $('layerList'), addLayer: $('addLayerBtn'), duplicateLayer: $('duplicateLayerBtn'),
    deleteLayer: $('deleteLayerBtn'), moveLayerUp: $('moveLayerUpBtn'), moveLayerDown: $('moveLayerDownBtn')
  };

  const art = ui.artCanvas.getContext('2d', { willReadFrequently: false });
  const onion = ui.onionCanvas.getContext('2d', { willReadFrequently: false });

  function makeLayer(source, index) {
    return {
      id: source && source.id ? String(source.id) : ('layer-' + Date.now() + '-' + Math.random().toString(36).slice(2)),
      name: source && typeof source.name === 'string' ? source.name : ('Calque ' + (index + 1)),
      visible: source && typeof source.visible === 'boolean' ? source.visible : true,
      locked: source && typeof source.locked === 'boolean' ? source.locked : false,
      strokes: source && Array.isArray(source.strokes) ? clone(source.strokes) : []
    };
  }

  function activeLayer(frame) {
    if (!frame.layers.length) frame.layers.push(makeLayer(null, 0));
    let layer = frame.layers.find((item) => item.id === frame.activeLayerId);
    if (!layer) {
      layer = frame.layers[frame.layers.length - 1];
      frame.activeLayerId = layer.id;
    }
    return layer;
  }

  function frameState(frame) {
    return { layers: clone(frame.layers), activeLayerId: frame.activeLayerId };
  }

  function makeFrame(source) {
    const legacyStrokes = source && Array.isArray(source.strokes) ? source.strokes : [];
    const layers = source && Array.isArray(source.layers) && source.layers.length
      ? source.layers.map((layer, index) => makeLayer(layer, index))
      : [makeLayer({ name: 'Dessin', strokes: legacyStrokes }, 0)];
    const frame = {
      id: source && Number.isFinite(source.id) ? source.id : Date.now() + Math.random(),
      name: source && typeof source.name === 'string' ? source.name : '',
      notes: source && typeof source.notes === 'string' ? source.notes : '',
      layers,
      activeLayerId: source && source.activeLayerId ? String(source.activeLayerId) : layers[0].id,
      undoStack: [],
      redoStack: []
    };
    activeLayer(frame);
    frame.undoStack = [frameState(frame)];
    Object.defineProperty(frame, 'strokes', {
      enumerable: false,
      get() { return activeLayer(this).strokes; },
      set(value) { activeLayer(this).strokes = Array.isArray(value) ? value : []; }
    });
    return frame;
  }

  function readProject() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.frames) || !parsed.frames.length) return null;
      const frames = parsed.frames.slice(0, MAX_FRAMES).map(makeFrame);
      return {
        title: typeof parsed.title === 'string' ? parsed.title : 'Nouveau film',
        fps: Number(parsed.fps) || 12,
        frames
      };
    } catch (error) {
      console.warn('Impossible de lire la sauvegarde locale.', error);
      return null;
    }
  }

  const restored = readProject();
  let projectTitle = restored ? restored.title : 'Nouveau film';
  let fps = restored ? restored.fps : 12;
  let frames = restored ? restored.frames : [makeFrame()];
  let activeIndex = 0;
  let currentTool = 'brush';
  let currentColor = '#20242a';
  let brushSize = 8;
  let activeStroke = null;
  let isDrawing = false;
  let isPlaying = false;
  let playbackTimer = null;
  let saveTimer = null;
  let toastTimer = null;
  let currentMode = 'draw';
  let draggedIndex = null;
  let zoom = 100;

  ui.projectTitle.value = projectTitle;
  ui.fps.value = String(fps);

  function pad(value) {
    return String(value).padStart(2, '0');
  }

  function frameTitle(frame, index) {
    return frame.name.trim() || ('Image ' + pad(index + 1));
  }

  function showToast(message) {
    ui.toast.textContent = message;
    ui.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ui.toast.classList.remove('show'), 2300);
  }

  function setSaveStatus(status) {
    ui.saveStatus.classList.remove('saving', 'error');
    if (status === 'saving') {
      ui.saveStatus.classList.add('saving');
      ui.saveStatus.lastChild.textContent = ' Sauvegarde…';
    } else if (status === 'error') {
      ui.saveStatus.classList.add('error');
      ui.saveStatus.lastChild.textContent = ' Export conseillé';
    } else {
      ui.saveStatus.lastChild.textContent = ' Enregistré localement';
    }
  }

  function serializableProject() {
    return {
      format: 'bozer-neural-2d',
      version: 1,
      title: projectTitle,
      fps,
      width: WIDTH,
      height: HEIGHT,
      frames: frames.map((frame) => ({
        id: frame.id,
        name: frame.name,
        notes: frame.notes,
        layers: frame.layers,
        activeLayerId: frame.activeLayerId
      }))
    };
  }

  function saveNow() {
    clearTimeout(saveTimer);
    setSaveStatus('saving');
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(serializableProject()));
      setSaveStatus('saved');
    } catch (error) {
      console.warn('La sauvegarde locale a échoué.', error);
      setSaveStatus('error');
      showToast('Mémoire locale saturée : exporte le projet pour le conserver.');
    }
  }

  function queueSave() {
    setSaveStatus('saving');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 400);
  }

  function drawOne(ctx, stroke, opacity, tint) {
    if (!stroke || !Array.isArray(stroke.points) || !stroke.points.length) return;
    const points = stroke.points;
    const isEraser = stroke.tool === 'eraser';
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.globalCompositeOperation = isEraser ? 'destination-out' : 'source-over';
    ctx.strokeStyle = tint && !isEraser ? tint : (stroke.color || '#20242a');
    ctx.fillStyle = tint && !isEraser ? tint : (stroke.color || '#20242a');
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(1, Number(stroke.size) || 8);

    const first = points[0];
    const last = points[points.length - 1];
    if (stroke.tool === 'line') {
      ctx.beginPath();
      ctx.moveTo(first.x, first.y);
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    } else if (stroke.tool === 'rect') {
      ctx.strokeRect(first.x, first.y, last.x - first.x, last.y - first.y);
    } else if (stroke.tool === 'ellipse') {
      const rx = Math.abs(last.x - first.x) / 2;
      const ry = Math.abs(last.y - first.y) / 2;
      if (rx > 0.5 && ry > 0.5) {
        ctx.beginPath();
        ctx.ellipse((first.x + last.x) / 2, (first.y + last.y) / 2, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (points.length === 1) {
      ctx.beginPath();
      ctx.arc(first.x, first.y, Math.max(0.5, (Number(stroke.size) || 8) / 2), 0, Math.PI * 2);
      ctx.fill();
    } else {
      for (let index = 1; index < points.length; index += 1) {
        const a = points[index - 1];
        const b = points[index];
        const pressure = Math.max(0.25, Math.min(1.3, ((a.p || 0.8) + (b.p || 0.8)) / 2));
        ctx.lineWidth = Math.max(0.8, (Number(stroke.size) || 8) * pressure);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawStrokes(ctx, strokes, opacity, tint) {
    ctx.save();
    for (const stroke of strokes || []) drawOne(ctx, stroke, opacity === undefined ? 1 : opacity, tint || null);
    ctx.restore();
  }

  function drawFrame(ctx, frame, opacity, tint) {
    if (!frame) return;
    const surface = document.createElement('canvas');
    surface.width = ctx.canvas.width;
    surface.height = ctx.canvas.height;
    const layerContext = surface.getContext('2d');
    const transform = ctx.getTransform ? ctx.getTransform() : { a: ctx.canvas.width / WIDTH, b: 0, c: 0, d: ctx.canvas.height / HEIGHT, e: 0, f: 0 };
    frame.layers.forEach((layer) => {
      if (!layer.visible) return;
      layerContext.setTransform(1, 0, 0, 1, 0, 0);
      layerContext.clearRect(0, 0, surface.width, surface.height);
      layerContext.setTransform(transform.a, transform.b, transform.c, transform.d, transform.e, transform.f);
      drawStrokes(layerContext, layer.strokes, opacity, tint);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(surface, 0, 0);
      ctx.restore();
    });
  }

  function renderCurrent() {
    const frame = frames[activeIndex];
    if (!frame) return;
    onion.clearRect(0, 0, WIDTH, HEIGHT);
    if (ui.onionToggle.checked && frames.length > 1) {
      const opacity = Number(ui.onionStrength.value) / 100;
      if (activeIndex > 0) drawFrame(onion, frames[activeIndex - 1], opacity, '#e58c8c');
      if (activeIndex < frames.length - 1) drawFrame(onion, frames[activeIndex + 1], opacity, '#81aeca');
    }
    art.clearRect(0, 0, WIDTH, HEIGHT);
    drawFrame(art, frame, 1, null);
    if (activeStroke) drawOne(art, activeStroke, 1, null);
    ui.canvasHeading.textContent = frameTitle(frame, activeIndex);
    ui.frameNumber.textContent = pad(activeIndex + 1);
    ui.frameCount.textContent = frames.length + (frames.length > 1 ? ' images' : ' image');
    renderLayers();
    updateSelection();
    updateHistoryButtons();
  }

  function drawThumbnail(canvas, frame) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.scale(canvas.width / WIDTH, canvas.height / HEIGHT);
    drawFrame(ctx, frame, 1, null);
    ctx.restore();
  }

  function renderTimeline() {
    ui.framesList.replaceChildren();
    frames.forEach((frame, index) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'frame-card' + (index === activeIndex ? ' active' : '');
      card.dataset.index = String(index);
      card.draggable = true;
      const thumb = document.createElement('canvas');
      thumb.width = 188;
      thumb.height = 106;
      const meta = document.createElement('span');
      meta.className = 'frame-meta';
      const number = document.createElement('b');
      number.textContent = pad(index + 1);
      const name = document.createElement('small');
      name.textContent = frame.name.trim() || 'Sans titre';
      meta.append(number, name);
      card.append(thumb, meta);
      ui.framesList.append(card);
      drawThumbnail(thumb, frame);
    });
    updateSelection();
    ui.frameCount.textContent = frames.length + (frames.length > 1 ? ' images' : ' image');
  }

  function renderStoryboard() {
    ui.storyGrid.replaceChildren();
    frames.forEach((frame, index) => {
      const card = document.createElement('article');
      card.className = 'story-card';
      const head = document.createElement('div');
      head.className = 'story-card-head';
      const label = document.createElement('b');
      label.textContent = pad(index + 1) + ' · ' + frameTitle(frame, index);
      const thumb = document.createElement('canvas');
      thumb.width = 320;
      thumb.height = 180;
      const note = document.createElement('p');
      note.textContent = frame.notes || 'Aucune note de réalisation.';
      const open = document.createElement('button');
      open.type = 'button';
      open.className = 'small-action';
      open.textContent = 'Ouvrir le dessin';
      open.addEventListener('click', () => {
        setActiveFrame(index);
        setMode('draw');
      });
      head.append(label);
      card.append(head, thumb, note, open);
      ui.storyGrid.append(card);
      drawThumbnail(thumb, frame);
    });
  }

  function updateSelection() {
    ui.framesList.querySelectorAll('.frame-card').forEach((card, index) => {
      card.classList.toggle('active', index === activeIndex);
    });
  }

  function updateHistoryButtons() {
    const frame = frames[activeIndex];
    ui.undo.disabled = !frame || frame.undoStack.length <= 1;
    ui.redo.disabled = !frame || frame.redoStack.length === 0;
  }

  function updateFrameInspector() {
    const frame = frames[activeIndex];
    if (!frame) return;
    ui.shotName.value = frame.name;
    renderLayers();
    ui.shotNotes.value = frame.notes;
    ui.frameNumber.textContent = pad(activeIndex + 1);
    ui.canvasHeading.textContent = frameTitle(frame, activeIndex);
  }

  function refreshAll() {
    renderCurrent();
    renderTimeline();
    renderStoryboard();
    updateFrameInspector();
  }

  function setActiveFrame(index) {
    stopPlayback();
    activeIndex = Math.max(0, Math.min(frames.length - 1, index));
    activeStroke = null;
    isDrawing = false;
    renderCurrent();
    updateFrameInspector();
    updateSelection();
  }

  function setMode(mode) {
    currentMode = mode;
    ui.drawView.hidden = mode !== 'draw';
    ui.storyView.hidden = mode !== 'story';
    ui.modeTabs.forEach((tab) => tab.classList.toggle('active', tab.dataset.mode === mode));
    if (mode === 'story') renderStoryboard();
    else renderCurrent();
  }

  function setTool(tool) {
    currentTool = tool;
    ui.tools.forEach((button) => button.classList.toggle('active', button.dataset.tool === tool));
    const names = { brush: 'Pinceau actif', eraser: 'Gomme active', line: 'Ligne active', rect: 'Rectangle actif', ellipse: 'Ellipse active' };
    ui.toolHint.textContent = names[tool] || 'Outil actif';
    ui.artCanvas.style.cursor = tool === 'eraser' ? 'cell' : 'crosshair';
  }

  function pushHistory(frame) {
    frame.undoStack.push(frameState(frame));
    if (frame.undoStack.length > 40) frame.undoStack.shift();
    frame.redoStack = [];
    updateHistoryButtons();
    queueSave();
  }

  function undo() {
    const frame = frames[activeIndex];
    if (!frame || frame.undoStack.length <= 1) return;
    frame.redoStack.push(frameState(frame));
    frame.undoStack.pop();
    const previous = frame.undoStack[frame.undoStack.length - 1];
    frame.layers = clone(previous.layers);
    frame.activeLayerId = previous.activeLayerId;
    renderCurrent();
    renderTimeline();
    renderStoryboard();
    queueSave();
  }

  function redo() {
    const frame = frames[activeIndex];
    if (!frame || frame.redoStack.length === 0) return;
    const next = frame.redoStack.pop();
    frame.layers = clone(next.layers);
    frame.activeLayerId = next.activeLayerId;
    frame.undoStack.push(frameState(frame));
    renderCurrent();
    renderTimeline();
    renderStoryboard();
    queueSave();
  }

  function renderLayers() {
    if (!ui.layerList) return;
    const frame = frames[activeIndex];
    if (!frame) return;
    ui.layerList.replaceChildren();
    frame.layers.forEach((layer, index) => {
      const row = document.createElement('div');
      row.className = 'layer-row' + (layer.id === frame.activeLayerId ? ' active' : '');
      row.dataset.layerId = layer.id;

      const select = document.createElement('button');
      select.type = 'button';
      select.className = 'layer-select';
      select.dataset.action = 'select';
      select.textContent = layer.name || ('Calque ' + (index + 1));

      const visible = document.createElement('button');
      visible.type = 'button';
      visible.className = 'layer-toggle' + (layer.visible ? ' on' : '');
      visible.dataset.action = 'visibility';
      visible.title = layer.visible ? 'Masquer le calque' : 'Afficher le calque';
      visible.setAttribute('aria-label', visible.title);
      visible.textContent = layer.visible ? '◉' : '○';

      const locked = document.createElement('button');
      locked.type = 'button';
      locked.className = 'layer-toggle' + (layer.locked ? ' on' : '');
      locked.dataset.action = 'lock';
      locked.title = layer.locked ? 'Déverrouiller' : 'Verrouiller';
      locked.setAttribute('aria-label', locked.title);
      locked.textContent = layer.locked ? '▣' : '▢';

      row.append(select, visible, locked);
      ui.layerList.append(row);
    });
  }

  function setActiveLayer(id) {
    const frame = frames[activeIndex];
    if (!frame || !frame.layers.some((layer) => layer.id === id)) return;
    frame.activeLayerId = id;
    activeStroke = null;
    isDrawing = false;
    renderLayers();
    renderCurrent();
    queueSave();
  }

  function addLayer(duplicate) {
    const frame = frames[activeIndex];
    if (!frame) return;
    const source = activeLayer(frame);
    const layer = makeLayer(duplicate ? {
      name: source.name + ' — copie',
      visible: source.visible,
      locked: false,
      strokes: source.strokes
    } : { name: 'Calque ' + (frame.layers.length + 1), visible: true, locked: false, strokes: [] }, frame.layers.length);
    frame.layers.push(layer);
    frame.activeLayerId = layer.id;
    pushHistory(frame);
    renderCurrent();
    renderTimeline();
    renderStoryboard();
    showToast(duplicate ? 'Calque dupliqué.' : 'Nouveau calque ajouté.');
  }

  function deleteLayer() {
    const frame = frames[activeIndex];
    if (!frame || frame.layers.length <= 1) {
      showToast('Un dessin doit garder au moins un calque.');
      return;
    }
    const index = frame.layers.findIndex((layer) => layer.id === frame.activeLayerId);
    if (index < 0) return;
    frame.layers.splice(index, 1);
    frame.activeLayerId = frame.layers[Math.max(0, index - 1)].id;
    pushHistory(frame);
    renderCurrent();
    renderTimeline();
    renderStoryboard();
    showToast('Calque supprimé.');
  }

  function moveLayer(direction) {
    const frame = frames[activeIndex];
    if (!frame) return;
    const index = frame.layers.findIndex((layer) => layer.id === frame.activeLayerId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= frame.layers.length) return;
    const [layer] = frame.layers.splice(index, 1);
    frame.layers.splice(target, 0, layer);
    pushHistory(frame);
    renderCurrent();
    renderTimeline();
    renderStoryboard();
  }

  function toggleLayerAction(id, action) {
    const frame = frames[activeIndex];
    const layer = frame && frame.layers.find((item) => item.id === id);
    if (!layer) return;
    if (action === 'visibility') layer.visible = !layer.visible;
    if (action === 'lock') layer.locked = !layer.locked;
    pushHistory(frame);
    renderCurrent();
    renderTimeline();
    renderStoryboard();
  }

  function pointerPosition(event) {
    const rect = ui.artCanvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(WIDTH, ((event.clientX - rect.left) / rect.width) * WIDTH)),
      y: Math.max(0, Math.min(HEIGHT, ((event.clientY - rect.top) / rect.height) * HEIGHT)),
      p: event.pointerType === 'pen' ? (event.pressure || 0.75) : 0.85
    };
  }

  function beginStroke(event) {
    if (isPlaying || event.button > 0) return;
    const frame = frames[activeIndex];
    if (activeLayer(frame).locked) {
      showToast('Ce calque est verrouillé.');
      return;
    }
    event.preventDefault();
    const point = pointerPosition(event);
    activeStroke = {
      tool: currentTool,
      color: currentColor,
      size: brushSize,
      points: [point]
    };
    isDrawing = true;
    try { ui.artCanvas.setPointerCapture(event.pointerId); } catch (error) {}
    renderCurrent();
  }

  function moveStroke(event) {
    if (!isDrawing || !activeStroke) return;
    event.preventDefault();
    const events = typeof event.getCoalescedEvents === 'function' ? event.getCoalescedEvents() : [event];
    const points = activeStroke.points;
    for (const part of events) {
      const nextPoint = pointerPosition(part);
      if (activeStroke.tool === 'line' || activeStroke.tool === 'rect' || activeStroke.tool === 'ellipse') {
        if (points.length === 1) points.push(nextPoint);
        else points[1] = nextPoint;
      } else {
        const last = points[points.length - 1];
        const dx = nextPoint.x - last.x;
        const dy = nextPoint.y - last.y;
        if ((dx * dx + dy * dy) > 0.35) points.push(nextPoint);
      }
    }
    renderCurrent();
  }

  function finishStroke(event) {
    if (!isDrawing || !activeStroke) return;
    if (event && Number.isFinite(event.clientX) && Number.isFinite(event.clientY)) {
      const point = pointerPosition(event);
      const points = activeStroke.points;
      if (activeStroke.tool === 'line' || activeStroke.tool === 'rect' || activeStroke.tool === 'ellipse') {
        if (points.length === 1) points.push(point);
        else points[1] = point;
      } else {
        const last = points[points.length - 1];
        if (!last || Math.abs(last.x - point.x) + Math.abs(last.y - point.y) > 0.5) points.push(point);
      }
    }
    if (activeStroke.points.length) {
      const frame = frames[activeIndex];
      frame.strokes.push(activeStroke);
      pushHistory(frame);
      renderCurrent();
      renderTimeline();
      renderStoryboard();
    }
    activeStroke = null;
    isDrawing = false;
  }

  function addFrame(duplicate) {
    if (frames.length >= MAX_FRAMES) {
      showToast('Limite du prototype : ' + MAX_FRAMES + ' images par projet.');
      return;
    }
    const source = frames[activeIndex];
    const frame = duplicate
      ? makeFrame({ id: Date.now() + Math.random(), name: source.name ? source.name + ' — copie' : '', notes: source.notes, layers: source.layers, activeLayerId: source.activeLayerId })
      : makeFrame({ id: Date.now() + Math.random(), name: '', notes: '', layers: [makeLayer({ name: 'Dessin', strokes: [] }, 0)] });
    frames.splice(activeIndex + 1, 0, frame);
    activeIndex += 1;
    refreshAll();
    queueSave();
    showToast(duplicate ? 'Image dupliquée : modifie la pose.' : 'Nouvelle image ajoutée.');
  }

  function deleteFrame() {
    if (frames.length <= 1) {
      showToast('Un projet doit garder au moins une image.');
      return;
    }
    frames.splice(activeIndex, 1);
    activeIndex = Math.min(activeIndex, frames.length - 1);
    refreshAll();
    queueSave();
    showToast('Image supprimée.');
  }

  function clearFrame() {
    const frame = frames[activeIndex];
    if (!frame || !frame.strokes.length) return;
    frame.strokes = [];
    pushHistory(frame);
    renderCurrent();
    renderTimeline();
    renderStoryboard();
    showToast('Dessin effacé sur cette image.');
  }

  function startPlayback() {
    if (isPlaying) return;
    isPlaying = true;
    ui.play.textContent = 'Ⅱ';
    ui.play.title = 'Arrêter l’animation';
    ui.onionCanvas.style.visibility = 'hidden';
    playbackTimer = setInterval(() => {
      activeIndex = (activeIndex + 1) % frames.length;
      renderCurrent();
      updateFrameInspector();
    }, 1000 / fps);
  }

  function stopPlayback() {
    if (playbackTimer) clearInterval(playbackTimer);
    playbackTimer = null;
    if (isPlaying) {
      isPlaying = false;
      ui.play.innerHTML = '▶ <span>Lire</span>';
      ui.play.title = 'Lire l’animation';
      ui.onionCanvas.style.visibility = 'visible';
      renderCurrent();
      updateFrameInspector();
    }
  }

  function togglePlayback() {
    if (isPlaying) stopPlayback();
    else startPlayback();
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function safeFilename(value) {
    return (value || 'bozer-neural').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'bozer-neural';
  }

  function paintFrame(canvas, frame) {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.scale(canvas.width / WIDTH, canvas.height / HEIGHT);
    drawFrame(ctx, frame, 1, null);
    ctx.restore();
  }

  function exportCurrentPng() {
    const width = Number(ui.exportResolution.value) || WIDTH;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = Math.round(width * HEIGHT / WIDTH);
    try {
      paintFrame(canvas, frames[activeIndex]);
      canvas.toBlob((blob) => {
        if (blob) downloadBlob(blob, safeFilename(projectTitle) + '-image-' + width + 'px-' + pad(activeIndex + 1) + '.png');
        else showToast('Le navigateur n’a pas pu créer cette image. Essaie une résolution plus petite.');
      }, 'image/png');
    } catch (error) {
      console.warn('Export PNG impossible à cette résolution.', error);
      showToast('Mémoire insuffisante pour cette résolution. Essaie 4K ou moins.');
    }
  }

  function exportSpriteSheet() {
    if (frames.length > 80) {
      showToast('Pour cette planche, utilise un projet de 80 images maximum.');
      return;
    }
    const cellWidth = 320;
    const cellHeight = 180;
    const columns = Math.min(4, Math.max(1, frames.length));
    const rows = Math.ceil(frames.length / columns);
    const canvas = document.createElement('canvas');
    canvas.width = columns * cellWidth;
    canvas.height = rows * cellHeight;
    const ctx = canvas.getContext('2d');
    frames.forEach((frame, index) => {
      const x = (index % columns) * cellWidth;
      const y = Math.floor(index / columns) * cellHeight;
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, cellWidth, cellHeight);
      ctx.scale(cellWidth / WIDTH, cellHeight / HEIGHT);
      drawFrame(ctx, frame, 1, null);
      ctx.restore();
      ctx.fillStyle = 'rgba(30,40,50,.55)';
      ctx.fillRect(x + 5, y + cellHeight - 22, 28, 17);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(pad(index + 1), x + 10, y + cellHeight - 10);
    });
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, safeFilename(projectTitle) + '-planche-images.png');
    }, 'image/png');
  }

  function exportVideo() {
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    if (typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      showToast('La vidéo WebM n’est pas prise en charge par ce navigateur. Exporte les images PNG.');
      return;
    }
    const supportedTypes = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    const mimeType = supportedTypes.find((type) => MediaRecorder.isTypeSupported(type)) || '';
    let recorder;
    try {
      paintFrame(canvas, frames[0]);
      const stream = canvas.captureStream(fps);
      recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      const chunks = [];
      recorder.ondataavailable = (event) => { if (event.data && event.data.size) chunks.push(event.data); };
      recorder.onerror = () => showToast('La création de la vidéo a échoué.');
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: recorder.mimeType || 'video/webm' });
        downloadBlob(blob, safeFilename(projectTitle) + '-animation.webm');
        stream.getTracks().forEach((track) => track.stop());
        showToast('Vidéo WebM prête.');
      };
      recorder.start(200);
      showToast('Création de la vidéo en cours…');
      let index = 1;
      const timer = setInterval(() => {
        if (index >= frames.length) {
          clearInterval(timer);
          setTimeout(() => { if (recorder.state !== 'inactive') recorder.stop(); }, Math.ceil(1000 / fps));
          return;
        }
        paintFrame(canvas, frames[index]);
        index += 1;
      }, 1000 / fps);
    } catch (error) {
      console.warn('Export vidéo indisponible.', error);
      showToast('Export vidéo indisponible dans ce navigateur.');
    }
  }

  function exportProject() {
    const data = JSON.stringify(serializableProject(), null, 2);
    downloadBlob(new Blob([data], { type: 'application/json' }), safeFilename(projectTitle) + '-projet.json');
    showToast('Copie du projet exportée.');
  }

  function importProject(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (!parsed || !Array.isArray(parsed.frames) || parsed.frames.length < 1 || parsed.frames.length > MAX_FRAMES) {
          throw new Error('Structure de projet invalide.');
        }
        const imported = parsed.frames.map((frame) => {
          if (!frame || (!Array.isArray(frame.strokes) && !Array.isArray(frame.layers))) throw new Error('Image invalide.');
          return makeFrame({
            id: Number.isFinite(frame.id) ? frame.id : Date.now() + Math.random(),
            name: typeof frame.name === 'string' ? frame.name : '',
            notes: typeof frame.notes === 'string' ? frame.notes : '',
            strokes: Array.isArray(frame.strokes) ? frame.strokes.slice(0, 20000) : [],
            layers: Array.isArray(frame.layers) ? frame.layers.slice(0, 40) : undefined,
            activeLayerId: frame.activeLayerId
          });
        });
        frames = imported;
        activeIndex = 0;
        projectTitle = typeof parsed.title === 'string' ? parsed.title : 'Projet importé';
        fps = [6, 8, 12, 15, 18, 24].includes(Number(parsed.fps)) ? Number(parsed.fps) : 12;
        ui.projectTitle.value = projectTitle;
        ui.fps.value = String(fps);
        refreshAll();
        saveNow();
        showToast('Projet importé avec succès.');
      } catch (error) {
        console.warn('Import refusé.', error);
        showToast('Ce fichier ne semble pas être un projet valide du studio.');
      }
      ui.importFile.value = '';
    };
    reader.onerror = () => showToast('Impossible de lire ce fichier.');
    reader.readAsText(file);
  }

  ui.artCanvas.addEventListener('pointerdown', beginStroke);
  ui.artCanvas.addEventListener('pointermove', moveStroke);
  ui.artCanvas.addEventListener('pointerup', finishStroke);
  ui.artCanvas.addEventListener('pointercancel', () => finishStroke(null));
  window.addEventListener('blur', () => finishStroke(null));

  ui.tools.forEach((button) => button.addEventListener('click', () => setTool(button.dataset.tool)));
  ui.color.addEventListener('input', () => { currentColor = ui.color.value; });
  ui.size.addEventListener('input', () => {
    brushSize = Number(ui.size.value);
    ui.sizeValue.textContent = brushSize + ' px';
  });
  ui.clear.addEventListener('click', clearFrame);
  ui.undo.addEventListener('click', undo);
  ui.redo.addEventListener('click', redo);
  ui.play.addEventListener('click', togglePlayback);
  ui.previous.addEventListener('click', () => setActiveFrame(activeIndex - 1));
  ui.next.addEventListener('click', () => setActiveFrame(activeIndex + 1));
  ui.add.addEventListener('click', () => addFrame(false));
  ui.storyAdd.addEventListener('click', () => { addFrame(false); setMode('draw'); });
  ui.duplicate.addEventListener('click', () => addFrame(true));
  ui.remove.addEventListener('click', deleteFrame);
  ui.onionToggle.addEventListener('change', renderCurrent);
  ui.onionStrength.addEventListener('input', renderCurrent);
  ui.fps.addEventListener('change', () => {
    fps = Number(ui.fps.value) || 12;
    if (isPlaying) { stopPlayback(); startPlayback(); }
    queueSave();
  });
  ui.zoom.addEventListener('input', () => {
    zoom = Number(ui.zoom.value);
    ui.zoomValue.textContent = zoom + '%';
    ui.stage.style.width = zoom + '%';
    ui.stage.style.maxWidth = 'none';
  });
  ui.projectTitle.addEventListener('input', () => {
    projectTitle = ui.projectTitle.value;
    queueSave();
  });
  ui.shotName.addEventListener('input', () => {
    frames[activeIndex].name = ui.shotName.value;
    ui.canvasHeading.textContent = frameTitle(frames[activeIndex], activeIndex);
    renderTimeline();
    renderStoryboard();
    queueSave();
  });
  ui.shotNotes.addEventListener('input', () => {
    frames[activeIndex].notes = ui.shotNotes.value;
    renderStoryboard();
    queueSave();
  });
  ui.addLayer.addEventListener('click', () => addLayer(false));
  ui.duplicateLayer.addEventListener('click', () => addLayer(true));
  ui.deleteLayer.addEventListener('click', deleteLayer);
  ui.moveLayerUp.addEventListener('click', () => moveLayer(1));
  ui.moveLayerDown.addEventListener('click', () => moveLayer(-1));
  ui.layerList.addEventListener('click', (event) => {
    const control = event.target.closest('[data-action]');
    const row = event.target.closest('[data-layer-id]');
    if (!control || !row) return;
    if (control.dataset.action === 'select') setActiveLayer(row.dataset.layerId);
    else toggleLayerAction(row.dataset.layerId, control.dataset.action);
  });
  ui.modeTabs.forEach((tab) => tab.addEventListener('click', () => setMode(tab.dataset.mode)));
  ui.framesList.addEventListener('click', (event) => {
    const card = event.target.closest('.frame-card');
    if (card) setActiveFrame(Number(card.dataset.index));
  });
  ui.framesList.addEventListener('dragstart', (event) => {
    const card = event.target.closest('.frame-card');
    if (!card) return;
    draggedIndex = Number(card.dataset.index);
    card.classList.add('dragging');
    event.dataTransfer.effectAllowed = 'move';
  });
  ui.framesList.addEventListener('dragover', (event) => {
    if (draggedIndex === null) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  });
  ui.framesList.addEventListener('drop', (event) => {
    event.preventDefault();
    const card = event.target.closest('.frame-card');
    if (!card || draggedIndex === null) return;
    const targetIndex = Number(card.dataset.index);
    const moved = frames.splice(draggedIndex, 1)[0];
    frames.splice(targetIndex, 0, moved);
    activeIndex = frames.indexOf(moved);
    draggedIndex = null;
    refreshAll();
    queueSave();
  });
  ui.framesList.addEventListener('dragend', () => {
    draggedIndex = null;
    ui.framesList.querySelectorAll('.dragging').forEach((card) => card.classList.remove('dragging'));
  });

  ui.exportProject.addEventListener('click', exportProject);
  ui.importProject.addEventListener('click', () => ui.importFile.click());
  ui.importFile.addEventListener('change', () => {
    const file = ui.importFile.files && ui.importFile.files[0];
    if (file) importProject(file);
  });
  ui.exportPng.addEventListener('click', exportCurrentPng);
  ui.exportSheet.addEventListener('click', exportSpriteSheet);
  ui.exportVideo.addEventListener('click', exportVideo);

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    const editing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      if (event.shiftKey) redo(); else undo();
      return;
    }
    if (editing || event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key.toLowerCase();
    const shortcuts = { b: 'brush', e: 'eraser', l: 'line', r: 'rect', o: 'ellipse' };
    if (shortcuts[key]) setTool(shortcuts[key]);
    else if (key === ' ') { event.preventDefault(); togglePlayback(); }
    else if (key === '[') { ui.size.value = String(Math.max(1, Number(ui.size.value) - 1)); ui.size.dispatchEvent(new Event('input')); }
    else if (key === ']') { ui.size.value = String(Math.min(70, Number(ui.size.value) + 1)); ui.size.dispatchEvent(new Event('input')); }
  });

  refreshAll();
  setTool('brush');
  setSaveStatus('saved');
  if (!restored) saveNow();
})();

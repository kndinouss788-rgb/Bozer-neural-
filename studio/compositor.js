'use strict';
(() => {
 const W=1280,H=720,PROJECT_KEY='bozerNeuralCompositor.v1',DB_NAME='bozer-neural-compositor-assets';
 const $=id=>document.getElementById(id),canvas=$('composite'),ctx=canvas.getContext('2d');
 const ui={list:$('layerList'),count:$('imageCount'),status:$('saveStatus'),empty:$('emptyInspector'),controls:$('controls'),title:$('selectedTitle'),selection:$('selectionStatus'),x:$('posX'),y:$('posY'),scale:$('scale'),scaleValue:$('scaleValue'),rotation:$('rotation'),rotationValue:$('rotationValue'),opacity:$('opacity'),opacityValue:$('opacityValue'),visibility:$('toggleVisibility'),lock:$('toggleLock'),up:$('moveUp'),down:$('moveDown'),remove:$('deleteLayer'),toast:$('toast'),size:$('exportSize')};
 let layers=[],selectedId=null,drag=null,toastTimer=null,playFrame=null,playStart=0,playOrigin=0,currentTime=0;\n const timeline=window.BozerCompositeTimeline;
 const id=()=>('image-'+Date.now()+'-'+Math.random().toString(36).slice(2,8));
 function notify(message){ui.toast.textContent=message;ui.toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>ui.toast.classList.remove('show'),2300);}
 function dbOpen(){return new Promise((resolve,reject)=>{if(!('indexedDB'in window)){reject(new Error('IndexedDB indisponible'));return;}const req=indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('images'))req.result.createObjectStore('images',{keyPath:'id'});};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
 async function storeImage(key,blob){const db=await dbOpen();return new Promise((resolve,reject)=>{const tx=db.transaction('images','readwrite');tx.objectStore('images').put({id:key,blob});tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};});}
 async function readImage(key){const db=await dbOpen();return new Promise((resolve,reject)=>{const tx=db.transaction('images','readonly'),req=tx.objectStore('images').get(key);req.onsuccess=()=>{const value=req.result||null;db.close();resolve(value);};req.onerror=()=>{db.close();reject(req.error);};});}
 async function deleteImage(key){const db=await dbOpen();return new Promise((resolve,reject)=>{const tx=db.transaction('images','readwrite');tx.objectStore('images').delete(key);tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};});}
 function selected(){return layers.find(layer=>layer.id===selectedId)||null;}
 function save(){
  try{localStorage.setItem(PROJECT_KEY,JSON.stringify({version:1,layers:layers.map(({image,objectUrl,blob,...layer})=>layer)}));ui.status.textContent='Enregistré localement';}
  catch(error){ui.status.textContent='Stockage plein : retire des images';}
 }
 function render(){
  draw(true);renderList();fillInspector();
  ui.count.textContent=layers.length+' image'+(layers.length===1?'':'s');
 }
 function draw(showSelection){
  ctx.clearRect(0,0,W,H);
  layers.forEach(layer=>{
   if(!layer.visible||!layer.image)return;
   ctx.save();const pose=timeline.sample(layer.keyframes||[],currentTime)||layer;ctx.globalAlpha=pose.opacity;ctx.translate(pose.x+layer.width/2,pose.y+layer.height/2);ctx.rotate(pose.rotation*Math.PI/180);ctx.drawImage(layer.image,-layer.width*pose.scale/2,-layer.height*pose.scale/2,layer.width*pose.scale,layer.height*pose.scale);ctx.restore();
  });
  const layer=selected();
  if(showSelection&&layer&&layer.visible){
   ctx.save();ctx.translate(layer.x+layer.width/2,layer.y+layer.height/2);ctx.rotate(layer.rotation*Math.PI/180);
   ctx.strokeStyle='#5b7482';ctx.lineWidth=2;ctx.setLineDash([8,5]);ctx.strokeRect(-layer.width*layer.scale/2,-layer.height*layer.scale/2,layer.width*layer.scale,layer.height*layer.scale);ctx.restore();
  }
 }
 function renderList(){
  ui.list.replaceChildren();
  layers.forEach((layer,index)=>{
   const row=document.createElement('div');row.className='layer-row'+(layer.id===selectedId?' active':'');row.dataset.id=layer.id;
   const select=document.createElement('button');select.type='button';select.className='layer-select';select.textContent=String(index+1).padStart(2,'0')+' · '+layer.name;
   select.addEventListener('click',()=>selectLayer(layer.id));
   const visible=document.createElement('button');visible.type='button';visible.className='icon-action';visible.textContent=layer.visible?'◉':'○';visible.title='Afficher/masquer';visible.addEventListener('click',()=>{layer.visible=!layer.visible;save();render();});
   const lock=document.createElement('button');lock.type='button';lock.className='icon-action';lock.textContent=layer.locked?'▣':'▢';lock.title='Verrouiller/déverrouiller';lock.addEventListener('click',()=>{layer.locked=!layer.locked;save();render();});
   row.append(select,visible,lock);ui.list.append(row);
  });
 }
 function selectLayer(key){selectedId=key;render();ui.selection.textContent=selected()?.name||'Aucun calque sélectionné';$('captureKeyframe').disabled=!selected();}
 function fillInspector(){
  const layer=selected();ui.empty.hidden=!!layer;ui.controls.hidden=!layer;ui.title.textContent=layer?.name||'Aucun calque';
  if(!layer)return;
  ui.x.value=Math.round(layer.x);ui.y.value=Math.round(layer.y);ui.scale.value=String(Math.round(layer.scale*100));ui.scaleValue.textContent=Math.round(layer.scale*100)+'%';
  ui.rotation.value=String(Math.round(layer.rotation));ui.rotationValue.textContent=Math.round(layer.rotation)+'°';ui.opacity.value=String(Math.round(layer.opacity*100));ui.opacityValue.textContent=Math.round(layer.opacity*100)+'%';
  ui.visibility.textContent=layer.visible?'Masquer':'Afficher';ui.lock.textContent=layer.locked?'Déverrouiller':'Verrouiller';ui.selection.textContent=layer.name+(layer.locked?' · Verrouillé':'');
 }
 function createImageLayer(file,blob){
  return new Promise((resolve,reject)=>{
   const objectUrl=URL.createObjectURL(blob),image=new Image();
   image.onload=()=>{
    const factor=Math.min(1,W/image.naturalWidth,H/image.naturalHeight);
    const width=image.naturalWidth*factor,height=image.naturalHeight*factor;
    resolve({id:id(),name:file.name.replace(/\.[^.]+$/,''),image,objectUrl,blob,x:(W-width)/2,y:(H-height)/2,width,height,scale:1,rotation:0,opacity:1,visible:true,locked:false});
   };
   image.onerror=()=>{URL.revokeObjectURL(objectUrl);reject(new Error('Image impossible à lire'));};
   image.src=objectUrl;
  });
 }
 async function importFiles(files){
  for(const file of files){
   if(!['image/png','image/jpeg','image/webp'].includes(file.type)){notify('Format ignoré : utilise PNG, JPG ou WebP.');continue;}
   if(file.size>40*1024*1024){notify('Image trop lourde (limite 40 Mo par fichier).');continue;}
   try{
    const key=id();await storeImage(key,file);
    const layer=await createImageLayer({name:key+'.'+file.name.split('.').pop()},file);
    layer.id=key;layers.push(layer);selectedId=key;
   }catch(error){console.error(error);notify('Import impossible pour '+file.name+'.');}
  }
  save();render();notify('Éléments ajoutés au compositing.');
 }
 function hitTest(point){
  for(let i=layers.length-1;i>=0;i--){
   const layer=layers[i];if(!layer.visible)continue;
   const dx=point.x-(layer.x+layer.width/2),dy=point.y-(layer.y+layer.height/2),angle=-layer.rotation*Math.PI/180;
   const x=dx*Math.cos(angle)-dy*Math.sin(angle),y=dx*Math.sin(angle)+dy*Math.cos(angle);
   if(Math.abs(x)<=layer.width*layer.scale/2&&Math.abs(y)<=layer.height*layer.scale/2)return layer;
  }
  return null;
 }
 function canvasPoint(event){const rect=canvas.getBoundingClientRect();return{x:(event.clientX-rect.left)*W/rect.width,y:(event.clientY-rect.top)*H/rect.height};}
 canvas.addEventListener('pointerdown',event=>{
  const point=canvasPoint(event),layer=hitTest(point);
  if(!layer){selectedId=null;render();return;}
  selectLayer(layer.id);
  if(layer.locked)return;
  drag={id:layer.id,start:point,x:layer.x,y:layer.y};canvas.setPointerCapture(event.pointerId);event.preventDefault();
 });
 canvas.addEventListener('pointermove',event=>{
  if(!drag)return;const point=canvasPoint(event),layer=selected();if(!layer)return;
  layer.x=drag.x+point.x-drag.start.x;layer.y=drag.y+point.y-drag.start.y;draw(true);fillInspector();
 });
 function endDrag(){if(!drag)return;drag=null;save();render();}
 canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag);
 function bindNumber(input,key){input.addEventListener('input',()=>{const layer=selected();if(!layer)return;layer[key]=Number(input.value)||0;save();draw(true);fillInspector();});}
 bindNumber(ui.x,'x');bindNumber(ui.y,'y');
 ui.scale.addEventListener('input',()=>{const layer=selected();if(!layer)return;layer.scale=Number(ui.scale.value)/100;ui.scaleValue.textContent=ui.scale.value+'%';save();draw(true);});
 ui.rotation.addEventListener('input',()=>{const layer=selected();if(!layer)return;layer.rotation=Number(ui.rotation.value);ui.rotationValue.textContent=ui.rotation.value+'°';save();draw(true);});
 ui.opacity.addEventListener('input',()=>{const layer=selected();if(!layer)return;layer.opacity=Number(ui.opacity.value)/100;ui.opacityValue.textContent=ui.opacity.value+'%';save();draw(true);});
 ui.visibility.addEventListener('click',()=>{const layer=selected();if(!layer)return;layer.visible=!layer.visible;save();render();});
 ui.lock.addEventListener('click',()=>{const layer=selected();if(!layer)return;layer.locked=!layer.locked;save();render();});
 function move(direction){const index=layers.findIndex(layer=>layer.id===selectedId),target=index+direction;if(index<0||target<0||target>=layers.length)return;const [layer]=layers.splice(index,1);layers.splice(target,0,layer);save();render();}
 ui.up.addEventListener('click',()=>move(1));ui.down.addEventListener('click',()=>move(-1));
 ui.remove.addEventListener('click',async()=>{const index=layers.findIndex(layer=>layer.id===selectedId);if(index<0)return;const [layer]=layers.splice(index,1);URL.revokeObjectURL(layer.objectUrl);try{await deleteImage(layer.id);}catch(e){console.warn(e);}selectedId=layers[Math.max(0,index-1)]?.id||null;save();render();});
 $('importImages').addEventListener('click',()=>$('imageFiles').click());
 $('imageFiles').addEventListener('change',()=>{const files=[...($('imageFiles').files||[])];if(files.length)importFiles(files);$('imageFiles').value='';});
 function exportComposite(){
  const width=Number(ui.size.value)||W,height=Math.round(width*H/W),output=document.createElement('canvas');output.width=width;output.height=height;
  try{const out=output.getContext('2d');out.scale(width/W,height/H);drawTo(out);output.toBlob(blob=>{if(!blob){notify('Export PNG impossible à cette résolution.');return;}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='bozer-neural-composite-'+width+'px.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1200);notify('Composite PNG exporté.');},'image/png');}
  catch(error){console.error(error);notify('Mémoire insuffisante : essaie une résolution plus petite.');}
 }
 function drawTo(target){layers.forEach(layer=>{if(!layer.visible||!layer.image)return;const pose=timeline.sample(layer.keyframes||[],currentTime)||layer;target.save();target.globalAlpha=pose.opacity;target.translate(pose.x+layer.width/2,pose.y+layer.height/2);target.rotate(pose.rotation*Math.PI/180);target.drawImage(layer.image,-layer.width*pose.scale/2,-layer.height*pose.scale/2,layer.width*pose.scale,layer.height*pose.scale);target.restore();});}
 $('exportPng').addEventListener('click',exportComposite);\n const timeInput=$('timelineTime'),keyButton=$('captureKeyframe'),playButton=$('playTimeline'),keyStatus=$('keyframeStatus');\n function setTime(value){currentTime=Math.max(0,Math.min(300,Number(value)||0));timeInput.value=String(currentTime);draw(true);keyStatus.textContent=currentTime.toFixed(1)+' s';}\n timeInput.addEventListener('input',()=>setTime(timeInput.value));\n keyButton.addEventListener('click',()=>{const layer=selected();if(!layer)return;layer.keyframes=timeline.upsert(layer.keyframes||[],{time:currentTime,x:layer.x,y:layer.y,scale:layer.scale,rotation:layer.rotation,opacity:layer.opacity});save();render();notify('Clé d’animation enregistrée.');});\n function stopTimeline(){if(playFrame!==null)cancelAnimationFrame(playFrame);playFrame=null;playButton.textContent='▶ Lire';}\n playButton.addEventListener('click',()=>{if(playFrame!==null){stopTimeline();return;}const end=Math.max(0,...layers.flatMap(l=>(l.keyframes||[]).map(k=>k.time)));if(end<=0){notify('Ajoute au moins une clé à un temps supérieur à zéro.');return;}playStart=performance.now();playOrigin=currentTime;playButton.textContent='Ⅱ Arrêter';const tick=now=>{setTime((playOrigin+(now-playStart)/1000)%(end||1));playFrame=requestAnimationFrame(tick);};playFrame=requestAnimationFrame(tick);});
 async function restore(){
  try{
   const meta=JSON.parse(localStorage.getItem(PROJECT_KEY)||'null');
   if(meta&&Array.isArray(meta.layers)){
    for(const item of meta.layers){
     try{const record=await readImage(item.id);if(!record?.blob)continue;const image=new Image(),objectUrl=URL.createObjectURL(record.blob);
      await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=objectUrl;});
      layers.push({...item,image,objectUrl,blob:record.blob});
     }catch(error){console.warn('Calque image non restauré',item.name,error);}
    }
    selectedId=layers[0]?.id||null;
   }
  }catch(error){console.warn('Projet de compositing illisible',error);}
  render();
 }
 window.addEventListener('beforeunload',()=>layers.forEach(layer=>URL.revokeObjectURL(layer.objectUrl)));
 restore();
})();
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const host=document.querySelector('#view');
const status=document.querySelector('#status');
const scene=new THREE.Scene();
scene.background=new THREE.Color('#e9eef1');
scene.fog=new THREE.Fog('#e9eef1',28,90);
const camera=new THREE.PerspectiveCamera(42,1,.1,300);
camera.position.set(10,8,13);
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
host.appendChild(renderer.domElement);
const orbit=new OrbitControls(camera,renderer.domElement);
orbit.enableDamping=true;orbit.target.set(0,1,0);
const transform=new TransformControls(camera,renderer.domElement);
scene.add(transform.getHelper());
transform.addEventListener('dragging-changed',e=>{orbit.enabled=!e.value;if(!e.value)saveLocal();});
transform.addEventListener('objectChange',()=>{if(selected)nameInput.value=selected.name;});
scene.add(new THREE.HemisphereLight(0xffffff,0x8997a2,2));
const key=new THREE.DirectionalLight(0xffffff,3);
key.position.set(7,12,8);key.castShadow=true;key.shadow.mapSize.set(2048,2048);scene.add(key);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(100,100),new THREE.MeshStandardMaterial({color:0xf8fafb,roughness:.9}));
floor.rotation.x=-Math.PI/2;floor.position.y=-.025;floor.receiveShadow=true;scene.add(floor);
const grid=new THREE.GridHelper(60,60,0xb7c3ca,0xd5dde1);grid.position.y=0;scene.add(grid);
const axes=new THREE.AxesHelper(2.5);axes.position.set(0,.02,0);scene.add(axes);
let selected=null;let serial=1;
const objects=[];
const nameInput=document.querySelector('#objectName');
const loader=new GLTFLoader();
const modelAnimations=new WeakMap();
const animationClipSelect=document.querySelector('#animationClipSelect');
const playAssetAnimationBtn=document.querySelector('#playAssetAnimationBtn');
const stopAssetAnimationBtn=document.querySelector('#stopAssetAnimationBtn');
const assetEntries=[];
let cameraFrames=[];
let cameraAnimation=null;
const cameraStoreKey='bozerNeuralScene3D.camera.v1';
const assetStoreKey='bozerNeuralScene3D.assets.v1';
const assetDbName='bozer-neural-asset-library';
function makeId(){return 'asset-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);}
function openAssetDb(){
 return new Promise((resolve,reject)=>{
  if(!('indexedDB' in window)){reject(new Error('IndexedDB indisponible'));return;}
  const request=indexedDB.open(assetDbName,1);
  request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains('models'))db.createObjectStore('models',{keyPath:'id'});};
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error||new Error('Ouverture IndexedDB impossible'));
 });
}
async function putAssetFile(id,name,buffer){
 const db=await openAssetDb();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('models','readwrite');tx.objectStore('models').put({id,name,buffer});
  tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error||new Error('Écriture asset impossible'));};
 });
}
async function getAssetFile(id){
 const db=await openAssetDb();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('models','readonly'),req=tx.objectStore('models').get(id);
  req.onsuccess=()=>{const value=req.result||null;db.close();resolve(value);};
  req.onerror=()=>{db.close();reject(req.error||new Error('Lecture asset impossible'));};
 });
}
async function removeAssetFile(id){
 const db=await openAssetDb();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('models','readwrite');tx.objectStore('models').delete(id);
  tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error||new Error('Suppression asset impossible'));};
 });
}
const modelInput=document.querySelector('#modelFile');
const assetList=document.querySelector('#assetList');
const cameraScrub=document.querySelector('#cameraScrub');
const cameraKeyCount=document.querySelector('#cameraKeyCount');
const renderSize=document.querySelector('#renderSize');
const renderImageBtn=document.querySelector('#renderImageBtn');
const captureCameraBtn=document.querySelector('#captureCameraBtn');
const playCameraBtn=document.querySelector('#playCameraBtn');
function saveAssetIndex(){try{localStorage.setItem(assetStoreKey,JSON.stringify(assetEntries));}catch(e){setStatus('Index asset saturé : exporte la scène GLB.');}}
function renderAssets(){
 assetList.replaceChildren();
 if(!assetEntries.length){const empty=document.createElement('small');empty.textContent='Aucun modèle importé.';assetList.append(empty);return;}
 assetEntries.forEach(entry=>{
  const row=document.createElement('div');row.className='asset-row';
  const selectBtn=document.createElement('button');selectBtn.type='button';selectBtn.className='asset-select';selectBtn.textContent=entry.name;
  selectBtn.addEventListener('click',()=>{const found=objects.find(o=>o.userData.assetId===entry.id);if(found)select(found);});
  const removeBtn=document.createElement('button');removeBtn.type='button';removeBtn.className='asset-remove';removeBtn.textContent='×';removeBtn.title='Retirer cet asset';
  removeBtn.addEventListener('click',()=>removeAsset(entry.id));
  row.append(selectBtn,removeBtn);assetList.append(row);
 });
}
function addLoadedAsset(gltf,entry){
 const root=gltf.scene||gltf.scenes?.[0];
 if(!root)throw new Error('Aucun objet 3D dans ce fichier.');
 root.name=entry.name;root.userData.assetId=entry.id;root.userData.isImportedAsset=true;
 root.traverse(node=>{if(node.isMesh){node.castShadow=true;node.receiveShadow=true;}});
 if(entry.position)root.position.fromArray(entry.position);
 if(entry.rotation)root.rotation.fromArray(entry.rotation);
 if(entry.scale)root.scale.fromArray(entry.scale);
 modelAnimations.set(root,{clips:Array.isArray(gltf.animations)?gltf.animations:[],mixer:null,action:null});
 scene.add(root);objects.push(root);select(root);renderAssets();
}
async function importModel(file){
 if(!file)return;
 if(!file.name.toLowerCase().endsWith('.glb')){setStatus('Choisis un fichier .glb autonome.');return;}
 try{
  const buffer=await file.arrayBuffer(),entry={id:makeId(),name:file.name.replace(/\.glb$/i,'')};
  await putAssetFile(entry.id,file.name,buffer);
  loader.parse(buffer,'',gltf=>{
   try{addLoadedAsset(gltf,entry);assetEntries.push(entry);saveAssetIndex();saveLocal();setStatus(entry.name+' importé dans la bibliothèque locale.');}
   catch(error){console.error(error);setStatus('Le modèle GLB n’a pas pu être ajouté.');}
  },error=>{console.error(error);setStatus('Fichier GLB invalide ou non pris en charge.');});
 }catch(error){console.error(error);setStatus('Import impossible : stockage local indisponible.');}
}
async function restoreAssets(){
 let metadata=[];try{metadata=JSON.parse(localStorage.getItem(assetStoreKey)||'[]');}catch(e){}
 if(!Array.isArray(metadata))metadata=[];
 assetEntries.push(...metadata);
 for(const entry of metadata){
  try{
   const cached=await getAssetFile(entry.id);if(!cached?.buffer)continue;
   await new Promise((resolve,reject)=>loader.parse(cached.buffer,'',gltf=>{try{addLoadedAsset(gltf,entry);resolve();}catch(e){reject(e);}},reject));
  }catch(error){console.warn('Asset non restauré',entry.name,error);}
 }
 renderAssets();
 if(metadata.length&&!assetEntries.length)setStatus('Les assets importés ne sont pas disponibles sur cet appareil.');
}
async function removeAsset(id){
 const object=objects.find(o=>o.userData.assetId===id);
 if(object){scene.remove(object);const index=objects.indexOf(object);if(index>=0)objects.splice(index,1);if(selected===object)select(null);}
 const index=assetEntries.findIndex(entry=>entry.id===id);if(index>=0)assetEntries.splice(index,1);
 try{await removeAssetFile(id);}catch(e){console.warn(e);}
 saveAssetIndex();saveLocal();renderAssets();
}
function exportRenderImage(){
 const width=Number(renderSize.value)||1920,height=Math.round(width*9/16);
 const gl=renderer.getContext(),maxSize=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
 if(width>maxSize||height>maxSize){setStatus('Cette carte graphique ne peut pas rendre cette résolution.');return;}
 const oldWidth=renderer.domElement.width,oldHeight=renderer.domElement.height,oldRatio=renderer.getPixelRatio();
 try{
  renderer.setPixelRatio(1);renderer.setSize(width,height,false);renderer.render(scene,camera);
  renderer.domElement.toBlob(blob=>{
   renderer.setPixelRatio(oldRatio);renderer.setSize(oldWidth/oldRatio,oldHeight/oldRatio,false);renderer.render(scene,camera);
   if(!blob){setStatus('Le navigateur n’a pas pu créer cette image.');return;}
   const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='bozer-neural-rendu-'+width+'px.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1200);
   setStatus('Rendu PNG '+width+' × '+height+' terminé.');
  },'image/png');
 }catch(error){
  console.error(error);renderer.setPixelRatio(oldRatio);renderer.setSize(oldWidth/oldRatio,oldHeight/oldRatio,false);renderer.render(scene,camera);setStatus('Mémoire insuffisante pour ce rendu. Essaie une résolution inférieure.');
 }
}
function snapshotCamera(){return{position:camera.position.toArray(),target:orbit.target.toArray(),fov:camera.fov};}
function saveCameraFrames(){try{localStorage.setItem(cameraStoreKey,JSON.stringify(cameraFrames));}catch(e){setStatus('Trajectoire caméra non sauvegardée.');}}
function renderCameraTrack(){
 cameraKeyCount.textContent=cameraFrames.length+' position'+(cameraFrames.length===1?'':'s');
 cameraScrub.max=String(Math.max(0,cameraFrames.length-1));cameraScrub.value=String(Math.max(0,cameraFrames.length-1));
 playCameraBtn.disabled=cameraFrames.length<2;
}
function applyCameraFrame(frame){
 if(!frame)return;camera.position.fromArray(frame.position);orbit.target.fromArray(frame.target);camera.fov=frame.fov||42;camera.updateProjectionMatrix();orbit.update();
}
function captureCamera(){cameraFrames.push(snapshotCamera());saveCameraFrames();renderCameraTrack();setStatus('Position caméra '+cameraFrames.length+' capturée.');}
function stopCameraAnimation(){if(cameraAnimation){cancelAnimationFrame(cameraAnimation);cameraAnimation=null;}playCameraBtn.textContent='▶ Lire';}
function playCamera(){
 if(cameraAnimation){stopCameraAnimation();return;}if(cameraFrames.length<2)return;
 const frames=cameraFrames.map(frame=>({position:new THREE.Vector3(...frame.position),target:new THREE.Vector3(...frame.target),fov:frame.fov||42}));
 const start=performance.now(),duration=Math.max(1500,(frames.length-1)*1800);playCameraBtn.textContent='Ⅱ Arrêter';
 const tick=now=>{
  const progress=Math.min(1,(now-start)/duration),scaled=progress*(frames.length-1),index=Math.min(frames.length-2,Math.floor(scaled)),mix=progress===1?1:scaled-index;
  camera.position.lerpVectors(frames[index].position,frames[index+1].position,mix);orbit.target.lerpVectors(frames[index].target,frames[index+1].target,mix);
  camera.fov=THREE.MathUtils.lerp(frames[index].fov,frames[index+1].fov,mix);camera.updateProjectionMatrix();orbit.update();renderer.render(scene,camera);
  if(progress<1)cameraAnimation=requestAnimationFrame(tick);else stopCameraAnimation();
 };
 cameraAnimation=requestAnimationFrame(tick);
}
function removeCameraFrames(){stopCameraAnimation();cameraFrames=[];saveCameraFrames();renderCameraTrack();setStatus('Trajectoire caméra effacée.');}
function buildCharacterRig(label='Mannequin 3D'){
 const token=makeId().replace(/[^a-zA-Z0-9]/g,'').slice(-8);
 const root=new THREE.Group();root.name=label;root.userData.characterRig=true;
 const skin=new THREE.MeshStandardMaterial({color:0xd6bca7,roughness:.78});
 const suit=new THREE.MeshStandardMaterial({color:0xe4eaed,roughness:.48,metalness:.08});
 const accent=new THREE.MeshStandardMaterial({color:0x9fb8c1,roughness:.38,metalness:.18});
 const dark=new THREE.MeshStandardMaterial({color:0x53636d,roughness:.6});
 const body=new THREE.Mesh(new THREE.SphereGeometry(.43,24,18),suit);body.name='Torso';body.scale.set(1,1.45,.68);body.position.y=1.85;body.castShadow=true;root.add(body);
 const pelvis=new THREE.Mesh(new THREE.SphereGeometry(.32,20,16),dark);pelvis.name='Pelvis';pelvis.scale.set(1,.7,.8);pelvis.position.y=1.25;root.add(pelvis);
 const headPivot=new THREE.Group();headPivot.name='Rig_'+token+'_Head';headPivot.position.set(0,2.68,0);root.add(headPivot);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.27,24,20),skin);head.name='Head';head.scale.set(.86,1.12,.85);head.position.y=.08;head.castShadow=true;headPivot.add(head);
 const facePanel=new THREE.Mesh(new THREE.BoxGeometry(.23,.08,.035),accent);facePanel.position.set(0,.1,.235);headPivot.add(facePanel);
 const joints={head:headPivot};
 function limb(parent,name,x,y,length,radius,material){
  const pivot=new THREE.Group();pivot.name='Rig_'+token+'_'+name;pivot.position.set(x,y,0);parent.add(pivot);
  const bone=new THREE.Mesh(new THREE.CylinderGeometry(radius*.78,radius,length,14),material);
  bone.position.y=-length/2;bone.castShadow=true;bone.receiveShadow=true;pivot.add(bone);
  const joint=new THREE.Mesh(new THREE.SphereGeometry(radius*1.12,14,12),material);joint.position.y=-length;joint.castShadow=true;pivot.add(joint);
  return pivot;
 }
 joints.leftArm=limb(root,'LeftArm',-.48,2.34,.74,.105,suit);
 joints.rightArm=limb(root,'RightArm',.48,2.34,.74,.105,suit);
 joints.leftLeg=limb(root,'LeftLeg',-.2,1.18,.88,.14,dark);
 joints.rightLeg=limb(root,'RightLeg',.2,1.18,.88,.14,dark);
 const leftFoot=new THREE.Mesh(new THREE.BoxGeometry(.22,.12,.42),accent);leftFoot.position.set(-.2,.08,.1);leftFoot.castShadow=true;root.add(leftFoot);
 const rightFoot=leftFoot.clone();rightFoot.position.x=.2;root.add(rightFoot);
 Object.values(joints).forEach(joint=>{joint.userData.rigJoint=true;});
 root.userData.joints=joints;
 const t=[0,.5,1];
 const walk=[
  new THREE.NumberKeyframeTrack(joints.leftArm.name+'.rotation[x]',t,[.5,-.5,.5]),
  new THREE.NumberKeyframeTrack(joints.rightArm.name+'.rotation[x]',t,[-.5,.5,-.5]),
  new THREE.NumberKeyframeTrack(joints.leftLeg.name+'.rotation[x]',t,[-.55,.55,-.55]),
  new THREE.NumberKeyframeTrack(joints.rightLeg.name+'.rotation[x]',t,[.55,-.55,.55]),
  new THREE.NumberKeyframeTrack(joints.head.name+'.rotation[y]',t,[0,.025,0])
 ];
 const run=[
  new THREE.NumberKeyframeTrack(joints.leftArm.name+'.rotation[x]',t,[.9,-.9,.9]),
  new THREE.NumberKeyframeTrack(joints.rightArm.name+'.rotation[x]',t,[-.9,.9,-.9]),
  new THREE.NumberKeyframeTrack(joints.leftLeg.name+'.rotation[x]',t,[-.9,.9,-.9]),
  new THREE.NumberKeyframeTrack(joints.rightLeg.name+'.rotation[x]',t,[.9,-.9,.9])
 ];
 modelAnimations.set(root,{clips:[new THREE.AnimationClip('Marche',1,walk),new THREE.AnimationClip('Course',1,run)],mixer:null,action:null});
 return root;
}
function addCharacterRig(){
 const rig=buildCharacterRig('Personnage articulé '+(objects.filter(o=>o.userData.characterRig).length+1));
 rig.position.set((objects.length%3-1)*2,0,Math.floor(objects.length/3)*2);
 scene.add(rig);objects.push(rig);select(rig);saveLocal();setStatus('Mannequin articulé ajouté : Marche et Course disponibles.');
}
function setStatus(s){status.textContent=s;}
function updateAnimationControls(obj){
 const data=obj?modelAnimations.get(obj):null;
 animationClipSelect.replaceChildren();
 const empty=document.createElement('option');empty.value='';empty.textContent=data?.clips?.length?'Choisir une animation':'Aucun clip d’animation';animationClipSelect.append(empty);
 (data?.clips||[]).forEach((clip,index)=>{const option=document.createElement('option');option.value=String(index);option.textContent=clip.name||('Animation '+(index+1));animationClipSelect.append(option);});
 const available=!!data?.clips?.length;
 animationClipSelect.disabled=!available;playAssetAnimationBtn.disabled=!available;stopAssetAnimationBtn.disabled=!available;
}
function playAssetAnimation(){
 const data=selected?modelAnimations.get(selected):null;
 const clip=data?.clips?.[Number(animationClipSelect.value)];
 if(!clip){setStatus('Sélectionne un modèle animé et un clip.');return;}
 if(!data.mixer)data.mixer=new THREE.AnimationMixer(selected);
 if(data.action)data.action.stop();
 data.action=data.mixer.clipAction(clip);data.action.reset().play();
 setStatus('Animation du modèle : '+(clip.name||'lecture'));
}
function stopAssetAnimation(){
 const data=selected?modelAnimations.get(selected):null;
 if(data?.action){data.action.stop();data.action=null;setStatus('Animation du modèle arrêtée.');}
}
function select(obj){
 selected=obj;transform.detach();
 if(obj){transform.attach(obj);document.querySelector('#selectedName').textContent=obj.name;nameInput.value=obj.name;}
 else{document.querySelector('#selectedName').textContent='Aucun objet';nameInput.value='';}
 updateAnimationControls(obj);
}
function add(kind){
 if(kind==='character'){addCharacterRig();return;}
 let geometry;
 if(kind==='sphere')geometry=new THREE.SphereGeometry(.8,32,24);
 else if(kind==='plane')geometry=new THREE.BoxGeometry(5,.12,5);
 else geometry=new THREE.BoxGeometry(1.6,1.6,1.6);
 const material=new THREE.MeshStandardMaterial({color:kind==='plane'?0xcbd7d8:0xd7e2e8,roughness:.62,metalness:.05});
 const mesh=new THREE.Mesh(geometry,material);
 mesh.name=(kind==='sphere'?'Sphère':kind==='plane'?'Plateforme':'Volume')+' '+serial++;
 mesh.position.set((objects.length%3-1)*2,kind==='plane'?.05:.85,Math.floor(objects.length/3)*2);
 mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.primitiveKind=kind;scene.add(mesh);objects.push(mesh);select(mesh);setStatus(mesh.name+' ajouté');saveLocal();
}
function saveLocal(){
 const data=objects.filter(o=>o.userData.primitiveKind||o.userData.characterRig).map(o=>({
  name:o.name,kind:o.userData.characterRig?'character':o.userData.primitiveKind,
  position:o.position.toArray(),rotation:o.rotation.toArray(),scale:o.scale.toArray(),
  color:o.material?.color?.getHex?.()||0xd7e2e8,
  joints:o.userData.characterRig?Object.fromEntries(Object.entries(o.userData.joints).map(([key,joint])=>[key,[joint.rotation.x,joint.rotation.y,joint.rotation.z]])):undefined
 }));
 const assetTransforms=assetEntries.map(entry=>{const o=objects.find(item=>item.userData.assetId===entry.id);return{...entry,position:o?o.position.toArray():entry.position,rotation:o?o.rotation.toArray():entry.rotation,scale:o?o.scale.toArray():entry.scale};});
 try{localStorage.setItem('bozerNeuralScene3D.v1',JSON.stringify(data));localStorage.setItem(assetStoreKey,JSON.stringify(assetTransforms));saveCameraFrames();setStatus('Scène, assets et caméra sauvegardés sur cet appareil');}catch(e){setStatus('Sauvegarde impossible : exporte la scène GLB');}
}
function restore(){
 try{
  const data=JSON.parse(localStorage.getItem('bozerNeuralScene3D.v1')||'[]');
  data.forEach(d=>{
   let object;
   if(d.kind==='character'){
    object=buildCharacterRig(d.name||'Personnage articulé');
    Object.entries(d.joints||{}).forEach(([key,rotation])=>{const joint=object.userData.joints[key];if(joint&&Array.isArray(rotation))joint.rotation.set(rotation[0]||0,rotation[1]||0,rotation[2]||0);});
   }else{
    const g=d.kind==='sphere'?new THREE.SphereGeometry(.8,32,24):d.kind==='plane'?new THREE.BoxGeometry(5,.12,5):new THREE.BoxGeometry(1.6,1.6,1.6);
    object=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:d.color||0xd7e2e8,roughness:.62}));object.userData.primitiveKind=d.kind||'box';object.castShadow=true;object.receiveShadow=true;
   }
   object.name=d.name;object.position.fromArray(d.position||[0,0,0]);object.rotation.fromArray(d.rotation||[0,0,0]);object.scale.fromArray(d.scale||[1,1,1]);scene.add(object);objects.push(object);
  });
  cameraFrames=JSON.parse(localStorage.getItem(cameraStoreKey)||'[]');if(!Array.isArray(cameraFrames))cameraFrames=[];renderCameraTrack();
  if(objects.length)setStatus(objects.length+' objet(s) restauré(s)');
 }catch(e){console.warn(e);setStatus('Nouvelle scène');}
}
document.querySelectorAll('[data-add]').forEach(b=>b.addEventListener('click',()=>add(b.dataset.add)));
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{transform.setMode(b.dataset.mode);document.querySelectorAll('[data-mode]').forEach(x=>x.classList.toggle('selected',x===b));}));
document.querySelector('#delete').addEventListener('click',()=>{if(!selected)return;const id=selected.userData.assetId;scene.remove(selected);const i=objects.indexOf(selected);if(i>=0)objects.splice(i,1);select(null);if(id)removeAsset(id);else saveLocal();});
document.querySelector('#save').addEventListener('click',saveLocal);
nameInput.addEventListener('change',()=>{if(selected){selected.name=nameInput.value.trim()||'Objet';document.querySelector('#selectedName').textContent=selected.name;saveLocal();}});
document.querySelector('#export').addEventListener('click',async()=>{try{
 const exporter=new GLTFExporter(),exportRoot=new THREE.Group(),clips=[];
 exportRoot.name='BOZER NEURAL Scene';
 objects.forEach(object=>{exportRoot.add(object.clone(true));const data=modelAnimations.get(object);if(data?.clips?.length)clips.push(...data.clips);});
 if(cameraFrames.length>1){
  const cameraNode=camera.clone();cameraNode.name='BOZER_CinematicCamera';exportRoot.add(cameraNode);
  const times=cameraFrames.map((frame,index)=>index*1.8),positions=[],quaternions=[];
  cameraFrames.forEach(frame=>{cameraNode.position.fromArray(frame.position);cameraNode.lookAt(new THREE.Vector3(...frame.target));cameraNode.updateMatrix();positions.push(...cameraNode.position.toArray());quaternions.push(...cameraNode.quaternion.toArray());});
  const tracks=[new THREE.VectorKeyframeTrack('BOZER_CinematicCamera.position',times,positions),new THREE.QuaternionKeyframeTrack('BOZER_CinematicCamera.quaternion',times,quaternions)];
  clips.push(new THREE.AnimationClip('Trajectoire caméra',times[times.length-1],tracks));
 }
 const result=await exporter.parseAsync(exportRoot,{binary:true,onlyVisible:true,animations:clips});
 const blob=new Blob([result],{type:'model/gltf-binary'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download='bozer-neural-scene.glb';a.click();setTimeout(()=>URL.revokeObjectURL(url),1200);
 setStatus('Scène GLB exportée'+(clips.length?' avec animation(s)':'')+'.');
}catch(e){console.error(e);setStatus('Export GLB impossible dans ce navigateur');}});
const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();
renderer.domElement.addEventListener('pointerdown',e=>{if(transform.dragging)return;const r=renderer.domElement.getBoundingClientRect();pointer.x=((e.clientX-r.left)/r.width)*2-1;pointer.y=-((e.clientY-r.top)/r.height)*2+1;raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObjects(objects,true)[0];let root=hit?.object||null;while(root&&root.parent!==scene)root=root.parent;select(root);});
document.querySelector('#importModelBtn').addEventListener('click',()=>modelInput.click());
renderImageBtn.addEventListener('click',exportRenderImage);
playAssetAnimationBtn.addEventListener('click',playAssetAnimation);
stopAssetAnimationBtn.addEventListener('click',stopAssetAnimation);
modelInput.addEventListener('change',()=>{const file=modelInput.files?.[0];if(file)importModel(file);modelInput.value='';});
captureCameraBtn.addEventListener('click',captureCamera);
playCameraBtn.addEventListener('click',playCamera);
document.querySelector('#clearCameraBtn').addEventListener('click',removeCameraFrames);
cameraScrub.addEventListener('input',()=>{const frame=cameraFrames[Number(cameraScrub.value)];if(frame)applyCameraFrame(frame);});
function resize(){const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);}
new ResizeObserver(resize).observe(host);resize();restore();renderAssets();restoreAssets();
const animationClock=new THREE.Clock();
function animate(){
 requestAnimationFrame(animate);
 const delta=animationClock.getDelta();
 objects.forEach(object=>{const data=modelAnimations.get(object);if(data?.mixer)data.mixer.update(delta);});
 if(!cameraAnimation){orbit.update();renderer.render(scene,camera);}
}
animate();

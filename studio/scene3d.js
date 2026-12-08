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
const cameraViewStoreKey='bozerNeuralScene3D.cameraView.v1';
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
 root.name=entry.name;root.userData.assetId=entry.id;root.userData.isImportedAsset=true;root.userData.poseKeyframes=Array.isArray(entry.poseKeyframes)?entry.poseKeyframes:[];
 root.traverse(node=>{if(node.isMesh){node.castShadow=true;node.receiveShadow=true;}});
 const rigJoints=window.BozerSceneRigging.collectSkinnedJoints(root);
 if(Object.keys(rigJoints).length){root.userData.joints=rigJoints;window.BozerSceneRigging.restoreJointRotations(rigJoints,entry.jointRotations||{});}
 if(entry.position)root.position.fromArray(entry.position);
 if(entry.rotation)root.rotation.fromArray(entry.rotation);
 if(entry.scale)root.scale.fromArray(entry.scale);
 modelAnimations.set(root,{clips:Array.isArray(gltf.animations)?gltf.animations:[],mixer:null,action:null});
 scene.add(root);objects.push(root);select(root);renderAssets();
}
async function importModel(file){
 if(!file)return;
 if(!file.name.toLowerCase().endsWith('.glb')){setStatus('Choisis un fichier .glb autonome.');return;}
 if(!Number.isFinite(file.size)||file.size<=0||file.size>150*1024*1024){setStatus('Fichier vide ou trop volumineux (limite 150 Mo).');return;}
 try{
  const buffer=await file.arrayBuffer();
  if(buffer.byteLength<20||buffer.byteLength>150*1024*1024)throw new Error('Taille GLB invalide.');
  const gltf=await new Promise((resolve,reject)=>loader.parse(buffer,'',resolve,reject));
  const root=gltf.scene||gltf.scenes?.[0];
  if(!root)throw new Error('Aucune scène dans ce GLB.');
  const entry={id:makeId(),name:file.name.replace(/\.glb$/i,'')};
  await putAssetFile(entry.id,file.name,buffer);
  try{
   addLoadedAsset(gltf,entry);
   assetEntries.push(entry);saveAssetIndex();saveLocal();
   setStatus(entry.name+' importé dans la bibliothèque locale.');
  }catch(error){
   try{await removeAssetFile(entry.id);}catch(cleanupError){console.warn('Nettoyage GLB impossible',cleanupError);}
   throw error;
  }
 }catch(error){console.error(error);setStatus(error.message==='Taille GLB invalide.'?'Fichier GLB vide ou invalide.':'Import GLB impossible : fichier invalide ou stockage indisponible.');}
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

function buildArenCharacter(){
 const token=makeId().replace(/[^a-zA-Z0-9]/g,'').slice(-8);
 const root=new THREE.Group();root.name='Aren — avant l’éveil';root.userData.characterRig=true;root.userData.characterStyle='aren';
 const skin=new THREE.MeshStandardMaterial({color:0x82452f,roughness:.82});
 const skinLight=new THREE.MeshStandardMaterial({color:0x96583f,roughness:.8});
 const hair=new THREE.MeshStandardMaterial({color:0x17191d,roughness:.86});
 const jacket=new THREE.MeshStandardMaterial({color:0xe7e9e7,roughness:.72});
 const shirt=new THREE.MeshStandardMaterial({color:0x37434b,roughness:.82});
 const pants=new THREE.MeshStandardMaterial({color:0x303a43,roughness:.85});
 const shoes=new THREE.MeshStandardMaterial({color:0x697780,roughness:.72});
 const iris=new THREE.MeshStandardMaterial({color:0x4b2d1b,roughness:.5});
 const white=new THREE.MeshStandardMaterial({color:0xf7f5ef,roughness:.4});
 const dark=new THREE.MeshStandardMaterial({color:0x292323,roughness:.8});
 function part(parent,name,geometry,material,pos,scale){
  const m=new THREE.Mesh(geometry,material);m.name=name;m.position.set(...pos);if(scale)m.scale.set(...scale);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
 }
 const torsoPivot=new THREE.Group();torsoPivot.name='Rig_'+token+'_Torso';torsoPivot.position.y=1.55;root.add(torsoPivot);
 part(torsoPivot,'Veste claire',new THREE.SphereGeometry(.42,28,22),jacket,[0,.28,0],[1,1.38,.68]);
 part(torsoPivot,'T-shirt',new THREE.CylinderGeometry(.18,.22,.8,20),shirt,[0,.23,.03],[1,1,.72]);
 part(torsoPivot,'Col de veste',new THREE.TorusGeometry(.2,.035,8,24),jacket,[0,.69,.015],[1,.8,.8]).rotation.x=Math.PI/2;
 part(root,'Bassin',new THREE.SphereGeometry(.31,20,16),pants,[0,1.28,0],[1,.72,.82]);
 const headPivot=new THREE.Group();headPivot.name='Rig_'+token+'_Head';headPivot.position.set(0,2.57,0);root.add(headPivot);
 const faceShape=[
  [-.235,.055,.075],[-.205,.105,.105],[-.145,.155,.125],[-.065,.195,.14],
  [.025,.225,.145],[.12,.235,.14],[.215,.215,.125],[.30,.17,.105],[.365,.095,.075],[.39,.025,.045]
 ];
 const faceVertices=[],faceIndices=[],segments=64;
 for(let ring=0;ring<faceShape.length;ring++){
  const [y,w,d]=faceShape[ring];
  for(let i=0;i<segments;i++){
   const angle=(i/segments)*Math.PI*2;
   const front=Math.cos(angle);
   const x=Math.sin(angle)*w;
   let z=front*d;
   const noseZone=Math.max(0,1-Math.abs(y-.015)/.16)*Math.pow(Math.max(0,front),8);
   z+=noseZone*.018;
   faceVertices.push(x,y,z);
  }
 }
 for(let r=0;r<faceShape.length-1;r++)for(let i=0;i<segments;i++){
  const n=(i+1)%segments,a0=r*segments+i,a1=r*segments+n,b0=(r+1)*segments+i,b1=(r+1)*segments+n;
  faceIndices.push(a0,b0,a1,a1,b0,b1);
 }
 const faceGeometry=new THREE.BufferGeometry();
 faceGeometry.setAttribute('position',new THREE.Float32BufferAttribute(faceVertices,3));
 faceGeometry.setIndex(faceIndices);faceGeometry.computeVertexNormals();
 const faceMesh=part(headPivot,'Visage sculpté — silhouette faciale',faceGeometry,skinLight,[0,0,0]);
 faceMesh.material.side=THREE.DoubleSide;
 part(headPivot,'Pommette gauche',new THREE.SphereGeometry(.105,24,18),skinLight,[-.155,.015,.105],[1,.7,.42]);
 part(headPivot,'Pommette droite',new THREE.SphereGeometry(.105,24,18),skinLight,[.155,.015,.105],[1,.7,.42]);
 for(const side of [-1,1]){
  part(headPivot,'Oreille',new THREE.SphereGeometry(.072,24,18),skin,[side*.265,.075,-.005],[.72,1.05,.58]);
  part(headPivot,'Creux oreille',new THREE.SphereGeometry(.035,16,12),dark,[side*.278,.075,.025],[.65,.9,.28]);
  part(headPivot,'Lobe oreille',new THREE.SphereGeometry(.032,16,12),skin,[side*.27,.015,.005],[.8,.8,.7]);
 }
 const scalp=part(headPivot,'Base cheveux courts',new THREE.SphereGeometry(.275,32,24),hair,[0,.285,-.035],[1.02,.68,.94]);
 const curlGeo=new THREE.SphereGeometry(.022,7,6);
 for(let row=0;row<7;row++){
  const phi=.28+(row/7)*1.12;
  const count=Math.max(8,Math.round(34*Math.sin(phi)));
  for(let i=0;i<count;i++){
   const theta=(i/count)*Math.PI*2+(row%2)*.12;
   const x=.276*Math.sin(phi)*Math.cos(theta);
   const z=.276*Math.sin(phi)*Math.sin(theta)-.035;
   const y=.285+.19*Math.cos(phi);
   const curl=new THREE.Mesh(curlGeo,hair);curl.name='Boucle courte';curl.position.set(x,y,z);curl.scale.set(.9,1.15,.9);curl.castShadow=true;headPivot.add(curl);
  }
 }
 const face={};
 for(const side of ['L','R']){
  const x=side==='L'?-.105:.105;
  const eye=new THREE.Group();eye.name='Rig_'+token+'_Eye'+side;eye.position.set(x,.125,.248);headPivot.add(eye);face['eye'+side]=eye;
  part(eye,'Œil blanc',new THREE.SphereGeometry(.055,20,16),white,[0,0,0],[1,.72,.42]);
  const irisPivot=new THREE.Group();irisPivot.name='Rig_'+token+'_Iris'+side;irisPivot.position.set(0,-.005,.02);eye.add(irisPivot);face['iris'+side]=irisPivot;
  part(irisPivot,'Iris brun',new THREE.SphereGeometry(.028,16,12),iris,[0,0,0],[1,1,.48]);
  part(irisPivot,'Pupille',new THREE.SphereGeometry(.012,12,8),dark,[0,0,.012],[1,1,.5]);
  const brow=new THREE.Group();brow.name='Rig_'+token+'_Brow'+side;brow.position.set(x,.205,.245);headPivot.add(brow);face['brow'+side]=brow;
  part(brow,'Sourcil',new THREE.BoxGeometry(.112,.028,.028),hair,[0,0,0]).rotation.z=side==='L'?.08:-.08;
 }
 part(headPivot,'Arête du nez',new THREE.CapsuleGeometry(.022,.12,6,12),skin,[0,.045,.265],[1,1.05,.95]);
 part(headPivot,'Pointe du nez',new THREE.SphereGeometry(.046,24,18),skin,[0,-.015,.292],[1.16,.78,.92]);
 part(headPivot,'Aile du nez gauche',new THREE.SphereGeometry(.027,18,12),skin,[-.038,-.025,.275],[1,.76,.78]);
 part(headPivot,'Aile du nez droite',new THREE.SphereGeometry(.027,18,12),skin,[.038,-.025,.275],[1,.76,.78]);
 part(headPivot,'Philtrum',new THREE.CapsuleGeometry(.008,.045,3,6),skin,[0,-.065,.245],[1,1,.6]);
 const mouth=new THREE.Group();mouth.name='Rig_'+token+'_Mouth';mouth.position.set(0,-.035,.264);headPivot.add(mouth);face.mouth=mouth;
 part(mouth,'Ouverture bouche',new THREE.SphereGeometry(.046,18,12),dark,[0,0,0],[1,.2,.35]);
 part(mouth,'Lèvre supérieure',new THREE.SphereGeometry(.046,18,12),new THREE.MeshStandardMaterial({color:0x713b32,roughness:.62}),[0,.004,.009],[1.02,.31,.38]);
 part(mouth,'Lèvre inférieure',new THREE.SphereGeometry(.047,18,12),new THREE.MeshStandardMaterial({color:0x9b594b,roughness:.58}),[0,-.018,.012],[1.02,.28,.38]);
 part(root,'Cou',new THREE.CylinderGeometry(.09,.105,.2,16),skin,[0,2.48,0]);
 const joints={head:headPivot,torso:torsoPivot};
 function limb(name,x,y,length,radius,material,foot=false){
  const pivot=new THREE.Group();pivot.name='Rig_'+token+'_'+name;pivot.position.set(x,y,0);root.add(pivot);
  part(pivot,name+'_segment',new THREE.CylinderGeometry(radius*.78,radius,length,16),material,[0,-length/2,0]);
  part(pivot,name+'_joint',new THREE.SphereGeometry(radius*1.05,14,12),material,[0,-length,0]);
  const lowerLength=foot ? .54 : .43;
  const lower=new THREE.Group();lower.name='Rig_'+token+'_'+(foot?'Knee':'Elbow')+'_'+name;lower.position.set(0,-length,0);pivot.add(lower);pivot.userData.lower=lower;
  part(lower,name+'_segment_bas',new THREE.CylinderGeometry(radius*.68,radius*.78,lowerLength,16),material,[0,-lowerLength/2,0]);
  part(lower,name+'_joint_bas',new THREE.SphereGeometry(radius*.78,14,12),material,[0,-lowerLength,0]);
  if(foot){
   const ankle=new THREE.Group();ankle.name='Rig_'+token+'_Foot_'+name;ankle.position.set(0,-lowerLength,0);lower.add(ankle);pivot.userData.end=ankle;
   part(ankle,name+'_shoe',new THREE.BoxGeometry(.24,.14,.42),shoes,[0,-.045,.1]);
  }else{
   const hand=new THREE.Group();hand.name='Rig_'+token+'_Hand_'+name;hand.position.set(0,-lowerLength-.04,0);lower.add(hand);pivot.userData.end=hand;
   part(hand,'Paume',new THREE.SphereGeometry(.085,14,12),skin,[0,0,0],[.75,1,.5]);
   for(let i=0;i<4;i++)part(hand,'Doigt '+(i+1),new THREE.CapsuleGeometry(.011,.055,3,6),skin,[-.04+i*.027,-.06,.01]);
  }
  return pivot;
 }
 joints.leftArm=limb('Bras gauche',-.46,2.17,.7,.115,jacket);
 joints.rightArm=limb('Bras droit',.46,2.17,.7,.115,jacket);
 joints.leftLeg=limb('Jambe gauche',-.18,1.18,.54,.145,pants,true);
 joints.rightLeg=limb('Jambe droite',.18,1.18,.54,.145,pants,true);
 joints.leftForearm=joints.leftArm.userData.lower;joints.rightForearm=joints.rightArm.userData.lower;
 joints.leftKnee=joints.leftLeg.userData.lower;joints.rightKnee=joints.rightLeg.userData.lower;
 joints.leftHand=joints.leftArm.userData.end;joints.rightHand=joints.rightArm.userData.end;
 joints.leftFoot=joints.leftLeg.userData.end;joints.rightFoot=joints.rightLeg.userData.end;
 Object.assign(joints,face);
 const t=[0,.3,.6,.9,1.2],swing=[0,.48,0,-.48,0],opposite=swing.map(v=>-v);
 const walk=[
  new THREE.NumberKeyframeTrack(joints.leftArm.name+'.rotation[x]',t,swing.map(v=>v*.72)),
  new THREE.NumberKeyframeTrack(joints.rightArm.name+'.rotation[x]',t,opposite.map(v=>v*.72)),
  new THREE.NumberKeyframeTrack(joints.leftForearm.name+'.rotation[x]',t,[0,-.12,0,-.12,0]),
  new THREE.NumberKeyframeTrack(joints.rightForearm.name+'.rotation[x]',t,[-.12,0,-.12,0,-.12]),
  new THREE.NumberKeyframeTrack(joints.leftLeg.name+'.rotation[x]',t,opposite),
  new THREE.NumberKeyframeTrack(joints.rightLeg.name+'.rotation[x]',t,swing),
  new THREE.NumberKeyframeTrack(joints.leftKnee.name+'.rotation[x]',t,[.08,.52,.08,.02,.08]),
  new THREE.NumberKeyframeTrack(joints.rightKnee.name+'.rotation[x]',t,[.52,.08,.02,.08,.52]),
  new THREE.NumberKeyframeTrack(joints.leftFoot.name+'.rotation[x]',t,[0,-.16,0,.08,0]),
  new THREE.NumberKeyframeTrack(joints.rightFoot.name+'.rotation[x]',t,[.08,0,-.16,0,.08]),
  new THREE.NumberKeyframeTrack(joints.head.name+'.rotation[y]',t,[0,.025,0,-.02,0]),
  new THREE.NumberKeyframeTrack(joints.torso.name+'.rotation[z]',t,[-.018,.018,-.018,.018,-.018])
 ];
 const idle=[
  new THREE.NumberKeyframeTrack(joints.torso.name+'.scale[y]',[0,1.6,3.2],[1,1.012,1]),
  new THREE.NumberKeyframeTrack(joints.head.name+'.rotation[y]',[0,1.6,3.2],[0,.025,0]),
  new THREE.NumberKeyframeTrack(face.eyeL.name+'.scale[y]',[0,1.35,1.43,1.51,2.85,2.93,3.01,3.2],[1,1,.08,1,1,.08,1,1]),
  new THREE.NumberKeyframeTrack(face.eyeR.name+'.scale[y]',[0,1.35,1.43,1.51,2.85,2.93,3.01,3.2],[1,1,.08,1,1,.08,1,1])
 ];
 const smile=[
  new THREE.NumberKeyframeTrack(mouth.name+'.scale[y]',[0,.6,1.2],[1,1.5,1.5]),
  new THREE.NumberKeyframeTrack(face.browL.name+'.rotation[z]',[0,.6,1.2],[0,.08,.08]),
  new THREE.NumberKeyframeTrack(face.browR.name+'.rotation[z]',[0,.6,1.2],[0,-.08,-.08])
 ];
 const concern=[
  new THREE.NumberKeyframeTrack(face.browL.name+'.rotation[z]',[0,.6,1.2],[0,-.28,-.28]),
  new THREE.NumberKeyframeTrack(face.browR.name+'.rotation[z]',[0,.6,1.2],[0,.28,.28]),
  new THREE.NumberKeyframeTrack(mouth.name+'.scale[y]',[0,.6,1.2],[1,1.3,1.3]),
  new THREE.NumberKeyframeTrack(headPivot.name+'.rotation[x]',[0,.6,1.2],[0,.035,.035])
 ];
 const talk=[
  new THREE.NumberKeyframeTrack(mouth.name+'.scale[y]',[0,.18,.36,.54,.72,.9,1.08,1.26,1.4],[1,2.6,.7,2.1,1,2.7,.75,2,1]),
  new THREE.NumberKeyframeTrack(headPivot.name+'.rotation[x]',[0,.7,1.4],[0,.025,0])
 ];
 root.userData.joints=joints;
 modelAnimations.set(root,{clips:[
  new THREE.AnimationClip('Marche naturelle',1.2,walk),
  new THREE.AnimationClip('Respiration et clignements',3.2,idle),
  new THREE.AnimationClip('Expression — sourire discret',1.2,smile),
  new THREE.AnimationClip('Expression — inquiet',1.2,concern),
  new THREE.AnimationClip('Parole — bouche animée',1.4,talk)
 ],mixer:null,action:null});
 return root;
}
function buildWhiteCity2050(){
 const root=new THREE.Group();root.name='Cité blanche — Terre, 2050';root.userData.presetKind='city2050';
 const pearl=new THREE.MeshStandardMaterial({color:0xf1f3f1,roughness:.28,metalness:.12});
 const white=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.22,metalness:.08});
 const glass=new THREE.MeshPhysicalMaterial({color:0xb9d4df,roughness:.12,metalness:.18,transparent:true,opacity:.56,transmission:.18});
 const silver=new THREE.MeshStandardMaterial({color:0xaab9c0,roughness:.3,metalness:.55});
 const green=new THREE.MeshStandardMaterial({color:0x779b83,roughness:.88});
 const bark=new THREE.MeshStandardMaterial({color:0x8b7865,roughness:.9});
 const mountain=new THREE.MeshStandardMaterial({color:0xc8d5d7,roughness:1});
 function mesh(parent,name,geo,mat,pos,scale,rot){
  const m=new THREE.Mesh(geo,mat);m.name=name;m.position.set(...pos);if(scale)m.scale.set(...scale);if(rot)m.rotation.set(...rot);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
 }
 mesh(root,'Esplanade',new THREE.BoxGeometry(30,.16,24),pearl,[0,.03,0]);
 // Layered mountain silhouettes frame the bright city without obscuring it.
 for(let i=0;i<7;i++){
  const x=-18+i*6, height=4+(i%3)*1.3;
  mesh(root,'Montagne lointaine',new THREE.ConeGeometry(4.4,height,5),mountain,[x,height*.28,-17-(i%2)*2],[1.3,.72,.55],[0,(i%2)*.35,0]);
 }
 function tower(name,x,z,width,height,depth){
  const group=new THREE.Group();group.name=name;group.position.set(x,0,z);root.add(group);
  mesh(group,'Structure perlée',new THREE.BoxGeometry(width,height,depth),pearl,[0,height/2,0]);
  mesh(group,'Façade vitrée',new THREE.BoxGeometry(width*.72,height*.78,.045),glass,[0,height*.52,depth/2+.03]);
  for(let floor=1;floor<Math.floor(height/1.2);floor++){
   const y=floor*1.2;
   mesh(group,'Ligne de niveau',new THREE.BoxGeometry(width*1.04,.055,depth*1.02),silver,[0,y,0]);
   mesh(group,'Balcon-jardin',new THREE.BoxGeometry(width*.86,.12,depth*.22),white,[0,y+.12,depth*.55]);
  }
  mesh(group,'Toit lumineux',new THREE.BoxGeometry(width*1.08,.16,depth*1.08),white,[0,height+.08,0]);
  mesh(group,'Couronne vitrée',new THREE.CylinderGeometry(width*.12,width*.22,Math.min(1.8,height*.15),24),glass,[0,height+.8,0]);
  return group;
 }
 tower('Tour des jardins — ouest',-8,-5,3.5,12,3.4);
 tower('Tour des jardins — est',8,-6,3.8,15,3.8);
 tower('Résidence suspendue',-12,3,2.8,8,3);
 tower('Centre civique',12,2,3.2,10,3.2);
 tower('Tour centrale',0,-11,4.5,18,4);
 // Elevated pedestrian bridge between the two main towers.
 mesh(root,'Passerelle suspendue',new THREE.BoxGeometry(13,.22,.95),white,[0,6.8,-5]);
 mesh(root,'Verrière de la passerelle',new THREE.BoxGeometry(12.6,1.05,.08),glass,[0,7.35,-5]);
 for(const x of [-5.8,5.8])mesh(root,'Pilier de passerelle',new THREE.CylinderGeometry(.11,.16,6.5,16),silver,[x,3.3,-5]);
 // Garden islands, slender trees and a shallow reflecting pool.
 mesh(root,'Bassin miroir',new THREE.BoxGeometry(8,.08,2.2),glass,[0,.16,5]);
 for(const x of [-10,-6,6,10]){
  mesh(root,'Îlot végétal',new THREE.CylinderGeometry(1.4,1.6,.22,24),white,[x,.22,4]);
  mesh(root,'Tronc',new THREE.CylinderGeometry(.1,.16,1.8,12),bark,[x,.95,4]);
  mesh(root,'Couronne',new THREE.SphereGeometry(1,16,12),green,[x,2.15,4],[1.05,1.3,1.05]);
  mesh(root,'Feuillage haut',new THREE.SphereGeometry(.7,14,10),green,[x+.32,2.65,3.85],[.9,1,.9]);
 }
 // A clean public avenue guides the eye toward the skyline.
 mesh(root,'Avenue claire',new THREE.BoxGeometry(3,.025,17),white,[0,.13,7]);
 for(const x of [-2.1,2.1]){
  mesh(root,'Bordure avenue',new THREE.BoxGeometry(.07,.08,17),silver,[x,.18,7]);
 }
 return root;
}
function createOpeningShot(){
 const existingCity=objects.find(o=>o.userData.presetKind==='city2050');
 const existingAren=objects.find(o=>o.userData.characterStyle==='aren');
 const city=existingCity||buildWhiteCity2050();
 const aren=existingAren||buildArenCharacter();
 if(!existingCity){scene.add(city);objects.push(city);}
 if(!existingAren){aren.position.set(0,0,5.5);scene.add(aren);objects.push(aren);}
 cameraFrames=[
  {position:[19,12,23],target:[0,2,-2],fov:42},
  {position:[13,8.5,17],target:[0,2.2,-1],fov:42}
 ];
 camera.position.fromArray(cameraFrames[1].position);orbit.target.fromArray(cameraFrames[1].target);camera.fov=42;camera.updateProjectionMatrix();orbit.update();
 saveCameraFrames();renderCameraTrack();select(aren);saveLocal();
 setStatus('Plan d’ouverture prêt : Aren devant la cité blanche de 2050. Choisis « Marche d’Aren » pour tester son mouvement.');
}


const poseTimeInput=document.querySelector('#poseTime');
const capturePoseBtn=document.querySelector('#capturePoseBtn');
const playPoseBtn=document.querySelector('#playPoseBtn');
const stopPoseBtn=document.querySelector('#stopPoseBtn');
const deletePoseBtn=document.querySelector('#deletePoseBtn');
const poseScrub=document.querySelector('#poseScrub');
const poseKeyCount=document.querySelector('#poseKeyCount');
const jointControls=document.querySelector('#jointControls');
let poseAnimationFrame=null;
let posePlaybackStart=0;
let posePlaybackFrom=0;
const poseClockDuration=10;
function poseFrames(){return selected?.userData?.poseKeyframes||[];}

function renderJointControls(obj){
 jointControls.replaceChildren();
 const joints=obj?.userData?.joints;
 if(!joints||!Object.keys(joints).length){
  const note=document.createElement('small');note.textContent='Sélectionne Aren ou un personnage articulé pour régler ses articulations.';jointControls.append(note);return;
 }
 const labels={head:'Tête',torso:'Buste',leftArm:'Bras gauche',rightArm:'Bras droit',leftForearm:'Avant-bras gauche',rightForearm:'Avant-bras droit',leftHand:'Main gauche',rightHand:'Main droite',leftLeg:'Jambe gauche',rightLeg:'Jambe droite',leftKnee:'Genou gauche',rightKnee:'Genou droit',leftFoot:'Pied gauche',rightFoot:'Pied droit',eyeL:'Œil gauche',eyeR:'Œil droit',irisL:'Regard gauche',irisR:'Regard droit',browL:'Sourcil gauche',browR:'Sourcil droit',mouth:'Bouche'};
 Object.entries(joints).forEach(([key,joint],index)=>{
  const group=document.createElement('details');group.className='joint-group';if(index<2)group.open=true;
  const summary=document.createElement('summary');summary.textContent=labels[key]||key;group.append(summary);
  ['x','y','z'].forEach(axis=>{
   const row=document.createElement('label');row.className='joint-control';
   const caption=document.createElement('span');caption.textContent='Axe '+axis.toUpperCase();
   const value=document.createElement('output');value.textContent=Math.round(THREE.MathUtils.radToDeg(joint.rotation[axis]))+'°';
   const slider=document.createElement('input');slider.type='range';slider.min='-150';slider.max='150';slider.step='1';slider.value=String(Math.round(THREE.MathUtils.radToDeg(joint.rotation[axis])));
   slider.setAttribute('aria-label',(labels[key]||key)+' — axe '+axis.toUpperCase());
   slider.addEventListener('input',()=>{
    joint.rotation[axis]=THREE.MathUtils.degToRad(Number(slider.value));
    value.textContent=slider.value+'°';renderer.render(scene,camera);
   });
   slider.addEventListener('change',saveLocal);
   row.append(caption,slider,value);group.append(row);
  });
  jointControls.append(group);
 });
 const reset=document.createElement('button');reset.type='button';reset.className='joint-reset';reset.textContent='Réinitialiser les articulations';
 reset.addEventListener('click',()=>{
  Object.values(joints).forEach(joint=>joint.rotation.set(0,0,0));
  renderJointControls(obj);saveLocal();renderer.render(scene,camera);setStatus('Articulations réinitialisées.');
 });
 jointControls.append(reset);
}

function renderPoseTrack(){
 const frames=poseFrames();
 poseKeyCount.textContent=frames.length+' pose'+(frames.length===1?'':'s');
 poseScrub.max=String(poseClockDuration*24);
 playPoseBtn.disabled=frames.length<2;
 deletePoseBtn.disabled=!frames.length;
 capturePoseBtn.disabled=!selected;
 poseScrub.disabled=!selected||!frames.length;
}
function capturePose(){
 if(!selected)return setStatus('Sélectionne Aren ou un objet à animer.');
 const time=Math.max(0,Math.min(poseClockDuration,Number(poseTimeInput.value)||0));
 if(!selected.userData.poseKeyframes)selected.userData.poseKeyframes=[];
 const frame={
  time,
  position:selected.position.toArray(),
  rotation:selected.quaternion.toArray(),
  scale:selected.scale.toArray(),
  joints:selected.userData.joints?Object.fromEntries(Object.entries(selected.userData.joints).map(([name,joint])=>[name,joint.quaternion.toArray()])):null
 };
 const frames=selected.userData.poseKeyframes;
 const existing=frames.findIndex(item=>Math.abs(item.time-time)<.001);
 if(existing>=0)frames[existing]=frame;else frames.push(frame);
 frames.sort((a,b)=>a.time-b.time);
 saveLocal();renderPoseTrack();setStatus('Pose enregistrée à '+time.toFixed(2)+' s.');
}
function deletePose(){
 const frames=poseFrames();if(!selected||!frames.length)return;
 const time=Number(poseTimeInput.value)||0;
 let index=0;
 frames.forEach((frame,i)=>{if(Math.abs(frame.time-time)<Math.abs(frames[index].time-time))index=i;});
 const removed=frames.splice(index,1)[0];
 saveLocal();renderPoseTrack();
 if(frames.length)applyPoseAt(Math.min(time,frames[frames.length-1].time));
 setStatus('Pose de '+removed.time.toFixed(2)+' s supprimée.');
}
function applyPoseAt(time){
 const frames=poseFrames();
 if(!selected||!frames.length)return;
 let before=frames[0],after=frames[frames.length-1];
 for(let i=0;i<frames.length-1;i++){if(time>=frames[i].time&&time<=frames[i+1].time){before=frames[i];after=frames[i+1];break;}}
 const span=after.time-before.time,mix=span>0?THREE.MathUtils.clamp((time-before.time)/span,0,1):0;
 selected.position.fromArray(before.position).lerp(new THREE.Vector3(...after.position),mix);
 const qa=new THREE.Quaternion(...before.rotation),qb=new THREE.Quaternion(...after.rotation);
 selected.quaternion.copy(qa.slerp(qb,mix));
 selected.scale.fromArray(before.scale).lerp(new THREE.Vector3(...after.scale),mix);
 if(before.joints&&after.joints&&selected.userData.joints){
  Object.entries(selected.userData.joints).forEach(([name,joint])=>{
   const a=before.joints[name],b=after.joints[name];if(a&&b)joint.quaternion.copy(new THREE.Quaternion(...a).slerp(new THREE.Quaternion(...b),mix));
  });
 }
 poseScrub.value=String(Math.round(time*24));
 renderer.render(scene,camera);
}
function stopPosePlayback(){
 if(poseAnimationFrame!==null){cancelAnimationFrame(poseAnimationFrame);poseAnimationFrame=null;}
 playPoseBtn.textContent='▶ Lire les poses';
}
function playPoses(){
 const frames=poseFrames();if(frames.length<2)return;
 if(poseAnimationFrame!==null){stopPosePlayback();return;}
 posePlaybackStart=performance.now();posePlaybackFrom=frames[0].time;
 playPoseBtn.textContent='Ⅱ Arrêter';
 const duration=Math.max(.25,frames[frames.length-1].time-posePlaybackFrom);
 const tick=now=>{
  const elapsed=(now-posePlaybackStart)/1000;
  const time=Math.min(frames[frames.length-1].time,posePlaybackFrom+elapsed);
  applyPoseAt(time);poseTimeInput.value=time.toFixed(2);
  if(time<frames[frames.length-1].time)poseAnimationFrame=requestAnimationFrame(tick);
  else{stopPosePlayback();setStatus('Lecture des poses terminée.');}
 };
 poseAnimationFrame=requestAnimationFrame(tick);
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
 renderPoseTrack();
 renderJointControls(obj);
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
 const data=objects.filter(o=>o.userData.primitiveKind||o.userData.characterRig||o.userData.presetKind).map(o=>({
  name:o.name,kind:o.userData.characterRig?'character':(o.userData.presetKind||o.userData.primitiveKind),preset:o.userData.characterStyle||null,
  position:o.position.toArray(),rotation:o.rotation.toArray(),scale:o.scale.toArray(),
  color:o.material?.color?.getHex?.()||0xd7e2e8,
  poseKeyframes:o.userData.poseKeyframes||[],
  joints:o.userData.characterRig?Object.fromEntries(Object.entries(o.userData.joints).map(([key,joint])=>[key,[joint.rotation.x,joint.rotation.y,joint.rotation.z]])):undefined
 }));
 const assetTransforms=assetEntries.map(entry=>{const o=objects.find(item=>item.userData.assetId===entry.id);return{...entry,position:o?o.position.toArray():entry.position,rotation:o?o.rotation.toArray():entry.rotation,scale:o?o.scale.toArray():entry.scale,poseKeyframes:o?(o.userData.poseKeyframes||[]):(entry.poseKeyframes||[]),jointRotations:o?.userData?.joints?window.BozerSceneRigging.serializeJointRotations(o.userData.joints):(entry.jointRotations||{})};});
 try{localStorage.setItem('bozerNeuralScene3D.v1',JSON.stringify(data));localStorage.setItem(assetStoreKey,JSON.stringify(assetTransforms));saveCameraFrames();localStorage.setItem(cameraViewStoreKey,JSON.stringify(snapshotCamera()));setStatus('Scène, assets et caméra sauvegardés sur cet appareil');}catch(e){setStatus('Sauvegarde impossible : exporte la scène GLB');}
}
function restore(){
 try{
  const data=JSON.parse(localStorage.getItem('bozerNeuralScene3D.v1')||'[]');
  data.forEach(d=>{
   let object;
   if(d.kind==='character'){
    object=d.preset==='aren'?buildArenCharacter():buildCharacterRig(d.name||'Personnage articulé');
    Object.entries(d.joints||{}).forEach(([key,rotation])=>{const joint=object.userData.joints[key];if(joint&&Array.isArray(rotation))joint.rotation.set(rotation[0]||0,rotation[1]||0,rotation[2]||0);});
   }else if(d.kind==='city2050'){
    object=buildWhiteCity2050();
   }else{
    const g=d.kind==='sphere'?new THREE.SphereGeometry(.8,32,24):d.kind==='plane'?new THREE.BoxGeometry(5,.12,5):new THREE.BoxGeometry(1.6,1.6,1.6);
    object=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:d.color||0xd7e2e8,roughness:.62}));object.userData.primitiveKind=d.kind||'box';object.castShadow=true;object.receiveShadow=true;
   }
   object.name=d.name;object.userData.poseKeyframes=Array.isArray(d.poseKeyframes)?d.poseKeyframes:[];object.position.fromArray(d.position||[0,0,0]);object.rotation.fromArray(d.rotation||[0,0,0]);object.scale.fromArray(d.scale||[1,1,1]);scene.add(object);objects.push(object);
  });
  cameraFrames=JSON.parse(localStorage.getItem(cameraStoreKey)||'[]');if(!Array.isArray(cameraFrames))cameraFrames=[];renderCameraTrack();
  const savedView=JSON.parse(localStorage.getItem(cameraViewStoreKey)||'null');
  if(savedView?.position&&savedView?.target){camera.position.fromArray(savedView.position);orbit.target.fromArray(savedView.target);camera.fov=savedView.fov||42;camera.updateProjectionMatrix();orbit.update();}
  else if(cameraFrames.length)applyCameraFrame(cameraFrames[cameraFrames.length-1]);
  if(objects.length)setStatus(objects.length+' objet(s) restauré(s)');
 }catch(e){console.warn(e);setStatus('Nouvelle scène');}
}
document.querySelectorAll('[data-add]').forEach(b=>b.addEventListener('click',()=>add(b.dataset.add)));
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{transform.setMode(b.dataset.mode);document.querySelectorAll('[data-mode]').forEach(x=>x.classList.toggle('selected',x===b));}));
document.querySelector('#delete').addEventListener('click',()=>{if(!selected)return;const id=selected.userData.assetId;scene.remove(selected);const i=objects.indexOf(selected);if(i>=0)objects.splice(i,1);select(null);if(id)removeAsset(id);else saveLocal();});
document.querySelector('#save').addEventListener('click',saveLocal);
document.querySelector('#createOpeningShotBtn').addEventListener('click',createOpeningShot);
nameInput.addEventListener('change',()=>{if(selected){selected.name=nameInput.value.trim()||'Objet';document.querySelector('#selectedName').textContent=selected.name;saveLocal();}});
document.querySelector('#export').addEventListener('click',async()=>{try{
 const exporter=new GLTFExporter(),exportRoot=new THREE.Group(),clips=[];
 exportRoot.name='BOZER NEURAL Scene';
 objects.forEach(object=>{
  const exported=object.clone(true);exportRoot.add(exported);
  const data=modelAnimations.get(object);if(data?.clips?.length)clips.push(...data.clips);
  const frames=object.userData.poseKeyframes||[];
  if(frames.length>1){
   const times=frames.map(frame=>frame.time),positions=[],rotations=[],scales=[];
   frames.forEach(frame=>{positions.push(...frame.position);rotations.push(...frame.rotation);scales.push(...frame.scale);});
   const tracks=[
    new THREE.VectorKeyframeTrack(object.name+'.position',times,positions),
    new THREE.QuaternionKeyframeTrack(object.name+'.quaternion',times,rotations),
    new THREE.VectorKeyframeTrack(object.name+'.scale',times,scales)
   ];
   if(object.userData.joints){
    Object.entries(object.userData.joints).forEach(([jointName,joint])=>{
     const values=[];
     frames.forEach(frame=>values.push(...(frame.joints?.[jointName]||joint.quaternion.toArray())));
     tracks.push(new THREE.QuaternionKeyframeTrack(joint.name+'.quaternion',times,values));
    });
   }
   clips.push(new THREE.AnimationClip('Poses — '+object.name,times[times.length-1],tracks));
  }
 });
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
capturePoseBtn.addEventListener('click',capturePose);
deletePoseBtn.addEventListener('click',deletePose);
playPoseBtn.addEventListener('click',playPoses);
stopPoseBtn.addEventListener('click',stopPosePlayback);
poseScrub.addEventListener('input',()=>{const time=Number(poseScrub.value)/24;poseTimeInput.value=time.toFixed(2);applyPoseAt(time);});
poseTimeInput.addEventListener('change',()=>{if(selected&&poseFrames().length)applyPoseAt(Number(poseTimeInput.value)||0);});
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

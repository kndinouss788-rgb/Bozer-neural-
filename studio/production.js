'use strict';
(() => {
  const KEY='bozerNeuralProduction.v1';
  const $=id=>document.getElementById(id);
  const clone=value=>JSON.parse(JSON.stringify(value));
  const elements={
    projectName:$('projectName'),fps:$('fps'),shotList:$('shotList'),empty:$('emptyState'),
    detailHeading:$('detailHeading'),shotNumber:$('shotNumber'),editor:$('shotEditor'),noSelection:$('noSelection'),
    title:$('shotTitle'),type:$('shotType'),duration:$('shotDuration'),action:$('shotAction'),
    camera:$('shotCamera'),assets:$('shotAssets'),status:$('shotStatus'),timeline:$('timeline'),
    total:$('totalDuration'),stats:$('stats'),resources:$('resources'),toast:$('toast')
  };
  const makeShot=(source={})=>({
    id:source.id||('shot-'+Date.now()+'-'+Math.random().toString(36).slice(2,7)),
    title:typeof source.title==='string'?source.title:'Nouveau plan',
    type:['2d','3d','hybrid'].includes(source.type)?source.type:'hybrid',
    duration:Number.isFinite(Number(source.duration))?Math.max(.5,Math.min(120,Number(source.duration))):4,
    action:typeof source.action==='string'?source.action:'',
    camera:typeof source.camera==='string'?source.camera:'',
    assets:typeof source.assets==='string'?source.assets:'',
    status:['idea','storyboard','layout','animation','review','done'].includes(source.status)?source.status:'idea'
  });
  function read(){
    try{const value=JSON.parse(localStorage.getItem(KEY)||'null');if(value&&Array.isArray(value.shots))return value;}catch(e){console.warn('Production project could not be read',e);}return null;
  }
  const saved=read();
  let project={title:saved?.title||'BOZER NEURAL — Séquence 01',fps:saved?.fps||24,shots:saved?.shots?.map(makeShot)||[makeShot({title:'Plan d’ouverture',duration:5,action:'Présenter le lieu et installer l’ambiance.',camera:'Plan général, caméra stable.',status:'idea'})]};
  let activeId=project.shots[0]?.id||null;
  let toastTimer=null,previewTimer=null,previewing=false;
  elements.projectName.value=project.title;elements.fps.value=String(project.fps);
  const statusLabels={idea:'Idée',storyboard:'Storyboard',layout:'Layout',animation:'Animation',review:'À vérifier',done:'Validé'};
  function notify(message){elements.toast.textContent=message;elements.toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>elements.toast.classList.remove('show'),2200);}
  function save(){try{localStorage.setItem(KEY,JSON.stringify(project));}catch(e){notify('Stockage saturé : exporte le projet JSON.');}}
  function selected(){return project.shots.find(s=>s.id===activeId)||null;}
  function select(id){activeId=id;render();}
  function total(){return project.shots.reduce((sum,s)=>sum+s.duration,0);}
  function renderStats(){
    const count=project.shots.length,seconds=total(),done=project.shots.filter(s=>s.status==='done').length;
    elements.stats.replaceChildren();
    [['Plans',count],['Durée estimée',seconds.toFixed(1)+' s'],['Validés',done],['Cadence',project.fps+' i/s']].forEach(([label,value])=>{const box=document.createElement('div');box.className='stat';const small=document.createElement('span');small.textContent=label;const strong=document.createElement('b');strong.textContent=value;box.append(small,strong);elements.stats.append(box);});
  }
  function renderShots(){
    elements.shotList.replaceChildren();elements.empty.hidden=project.shots.length>0;
    project.shots.forEach((shot,index)=>{
      const row=document.createElement('div');row.className='shot-row'+(shot.id===activeId?' active':'');row.draggable=true;row.dataset.id=shot.id;
      const selectBtn=document.createElement('button');selectBtn.className='shot-select';selectBtn.type='button';
      const num=document.createElement('span');num.className='shot-index';num.textContent=String(index+1).padStart(2,'0');
      const textWrap=document.createElement('span');textWrap.className='shot-text';const title=document.createElement('b');title.textContent=shot.title||'Plan sans titre';const meta=document.createElement('small');meta.textContent=(shot.type==='2d'?'2D':shot.type==='3d'?'3D':'2D + 3D')+' · '+shot.duration+' s';textWrap.append(title,meta);selectBtn.append(num,textWrap);
      const badge=document.createElement('span');badge.className='status-pill '+shot.status;badge.textContent=statusLabels[shot.status];
      row.append(selectBtn,badge);selectBtn.addEventListener('click',()=>select(shot.id));
      row.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',shot.id);e.dataTransfer.effectAllowed='move';});
      row.addEventListener('dragover',e=>e.preventDefault());
      row.addEventListener('drop',e=>{e.preventDefault();const dragged=e.dataTransfer.getData('text/plain');reorder(dragged,shot.id);});
      elements.shotList.append(row);
    });
  }
  function fillEditor(){
    const shot=selected();elements.editor.hidden=!shot;elements.noSelection.hidden=!!shot;
    if(!shot){elements.detailHeading.textContent='Aucun plan';elements.shotNumber.textContent='—';return;}
    const index=project.shots.indexOf(shot);elements.detailHeading.textContent=shot.title||'Plan sans titre';elements.shotNumber.textContent='PLAN '+String(index+1).padStart(2,'0');
    elements.title.value=shot.title;elements.type.value=shot.type;elements.duration.value=String(shot.duration);elements.action.value=shot.action;elements.camera.value=shot.camera;elements.assets.value=shot.assets;elements.status.value=shot.status;
  }
  function renderTimeline(){
    elements.timeline.replaceChildren();
    project.shots.forEach((shot,index)=>{const block=document.createElement('button');block.type='button';block.className='timeline-block';block.dataset.type=shot.type;block.style.flexGrow=String(Math.max(.5,shot.duration));block.style.flexBasis='0';block.textContent=String(index+1).padStart(2,'0')+' · '+shot.title;block.title=shot.duration+' secondes';block.addEventListener('click',()=>select(shot.id));elements.timeline.append(block);});
    elements.total.textContent=total().toFixed(1)+' secondes · '+(total()*project.fps).toFixed(0)+' images';
  }
  function renderResources(){
    elements.resources.replaceChildren();
    let drawing=null,scene3d=null;
    try{drawing=JSON.parse(localStorage.getItem('bozerNeuralAnimationStudio.v1')||'null');}catch(e){}
    try{scene3d=JSON.parse(localStorage.getItem('bozerNeuralScene3D.v1')||'null');}catch(e){}
    const entries=[
      ['Projet 2D',drawing&&Array.isArray(drawing.frames)?drawing.frames.length+' images dessinées':'Aucun projet 2D enregistré',!!drawing],
      ['Scène 3D',Array.isArray(scene3d)?scene3d.length+' objets enregistrés':'Aucune scène 3D enregistrée',!!scene3d]
    ];
    entries.forEach(([name,detail,available])=>{const card=document.createElement('div');card.className='resource';const dot=document.createElement('i');dot.className=available?'available':'';const copy=document.createElement('div');const strong=document.createElement('b');strong.textContent=name;const small=document.createElement('small');small.textContent=detail;copy.append(strong,small);card.append(dot,copy);elements.resources.append(card);});
  }
  function render(){renderStats();renderShots();fillEditor();renderTimeline();renderResources();}
  function addShot(){const shot=makeShot({title:'Nouveau plan '+String(project.shots.length+1)});project.shots.push(shot);activeId=shot.id;save();render();elements.title.focus();notify('Plan ajouté.');}
  function duplicateShot(){const s=selected();if(!s)return;const copy=makeShot({...clone(s),id:undefined,title:s.title+' — copie'});const index=project.shots.indexOf(s);project.shots.splice(index+1,0,copy);activeId=copy.id;save();render();notify('Plan dupliqué.');}
  function deleteShot(){const index=project.shots.findIndex(s=>s.id===activeId);if(index<0)return;project.shots.splice(index,1);activeId=project.shots[Math.min(index,project.shots.length-1)]?.id||null;save();render();notify('Plan supprimé.');}
  function moveShot(direction){const index=project.shots.findIndex(s=>s.id===activeId),target=index+direction;if(index<0||target<0||target>=project.shots.length)return;const [shot]=project.shots.splice(index,1);project.shots.splice(target,0,shot);save();render();}
  function reorder(sourceId,targetId){const from=project.shots.findIndex(s=>s.id===sourceId),to=project.shots.findIndex(s=>s.id===targetId);if(from<0||to<0||from===to)return;const [shot]=project.shots.splice(from,1);project.shots.splice(to,0,shot);activeId=shot.id;save();render();}
  function bindField(element,key,converter=x=>x){element.addEventListener('input',()=>{const shot=selected();if(!shot)return;shot[key]=converter(element.value);save();if(key==='title')render();else renderStatsAndTimeline();});}
  function renderStatsAndTimeline(){renderStats();renderShots();renderTimeline();}
  bindField(elements.title,'title');bindField(elements.type,'type');bindField(elements.duration,'duration',x=>Math.max(.5,Math.min(120,Number(x)||.5)));bindField(elements.action,'action');bindField(elements.camera,'camera');bindField(elements.assets,'assets');bindField(elements.status,'status');
  elements.projectName.addEventListener('input',()=>{project.title=elements.projectName.value;save();});
  elements.fps.addEventListener('change',()=>{project.fps=Number(elements.fps.value)||24;save();renderStatsAndTimeline();});
  $('addShot').addEventListener('click',addShot);$('duplicateShot').addEventListener('click',duplicateShot);$('deleteShot').addEventListener('click',deleteShot);$('moveUp').addEventListener('click',()=>moveShot(-1));$('moveDown').addEventListener('click',()=>moveShot(1));
  async function exportProject(){try{const archive=window.BozerProductionBundle.build(project,localStorage);const index=JSON.parse(localStorage.getItem('bozerNeuralScene3D.assets.v1')||'[]');archive.binaryAssets=await window.BozerProductionBinaryBridge.collect(index,window.indexedDB,window.BozerBinaryAssetBundle);archive.manifest.externalBinaryAssets=archive.manifest.externalBinaryAssets.map(asset=>({...asset,storage:'bundle',included:true}));archive.manifest.note='Les médias binaires listés sont intégrés à cette archive.';const blob=new Blob([JSON.stringify(archive)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='bozer-neural-production-bundle.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);notify('Archive exportée · '+archive.manifest.included.length+' ateliers · '+archive.binaryAssets.length+' médias binaires intégrés.');}catch(error){notify('Export impossible : '+error.message);}}
  function importProject(file){const reader=new FileReader();reader.onload=()=>{try{const data=JSON.parse(String(reader.result||'{}'));const validation=window.BozerProductionProjectValidation(data);if(!validation.valid)throw new Error(validation.errors.slice(0,3).join(' '));const nextProject={title:typeof data.title==='string'?data.title:'Projet importé',fps:Number(data.fps)||24,shots:data.shots.map(makeShot)};project=nextProject;activeId=project.shots[0]?.id||null;elements.projectName.value=project.title;elements.fps.value=String(project.fps);save();render();notify('Projet importé.');}catch(e){notify(e instanceof SyntaxError?'Fichier JSON illisible.':'Projet refusé : '+(e.message||'données invalides'));}elements.importFile.value='';};reader.onerror=()=>notify('Lecture du fichier impossible.');reader.readAsText(file);}
  async function importBundle(file){
 const reader=new FileReader();
 reader.onload=async()=>{
  try{
   const archive=JSON.parse(String(reader.result||'{}'));
   const archiveCheck=window.BozerProductionBundle.validate(archive);
   if(!archiveCheck.valid)throw new Error(archiveCheck.reason||'Archive invalide.');
   if(!Array.isArray(archive.binaryAssets))throw new Error('Archive sans médias binaires intégrés.');
   const projectCheck=window.BozerProductionProjectValidation(archive.project);
   if(!projectCheck.valid)throw new Error(projectCheck.errors.slice(0,3).join(' '));
   const nextProject={title:archive.project.title||'Projet restauré',fps:Number(archive.project.fps)||24,shots:archive.project.shots.map(makeShot)};
   const binaryCount=await window.BozerProductionBinaryBridge.restore(archive.binaryAssets,window.indexedDB,window.BozerBinaryAssetBundle);
   const result=window.BozerProductionBundle.restore(archive,localStorage);
   project=nextProject;
   activeId=project.shots[0]?.id||null;
   elements.projectName.value=project.title;
   elements.fps.value=String(project.fps);
   save();
   render();
   const warning=result.externalAssets?' Médias externes non restaurés : '+result.externalAssets+'.':'';
   notify('Archive restaurée · '+result.restored+' éléments locaux · '+binaryCount+' médias binaires.'+warning);
  }catch(error){
   notify('Restauration impossible : '+(error.message||'archive invalide'));
  }
  elements.importBundleFile.value='';
 };
 reader.onerror=()=>{notify('Lecture de l’archive impossible.');elements.importBundleFile.value='';};
 reader.readAsText(file);
}
$('importBundleBtn').addEventListener('click',()=>$('importBundleFile').click());
$('importBundleFile').addEventListener('change',()=>{const file=$('importBundleFile').files?.[0];if(file)importBundle(file);});
$('exportBtn').addEventListener('click',exportProject);$('importBtn').addEventListener('click',()=>$('importFile').click());$('importFile').addEventListener('change',()=>{const file=$('importFile').files?.[0];if(file)importProject(file);});
  $('playAnimatic').addEventListener('click',()=>{if(previewing){clearInterval(previewTimer);previewTimer=null;previewing=false;$('playAnimatic').textContent='▶ Prévisualiser le rythme';return;}if(!project.shots.length){notify('Ajoute au moins un plan.');return;}previewing=true;let index=0;$('playAnimatic').textContent='Ⅱ Arrêter';const step=()=>{if(index>=project.shots.length){clearInterval(previewTimer);previewTimer=null;previewing=false;$('playAnimatic').textContent='▶ Prévisualiser le rythme';return;}select(project.shots[index].id);const current=project.shots[index++];previewTimer=setTimeout(step,Math.max(500,current.duration*1000));};step();});
  window.addEventListener('beforeunload',()=>{if(previewTimer)clearTimeout(previewTimer);});
  render();
})();
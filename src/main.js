import { editDetails,normalizeDetails,projectColors } from './details.js'
import './style.css'
import { production } from './production.js'
import { createMeshSession } from './mesh-session.js'
import MeshWorker from './mesh.worker.js?worker&inline'
import { defaults, eyePositions, fonts, icons, modes, mounts, presets, printerProfiles, nozzleSize, restorePalette, shapes } from './project.js'
import { svg } from './icons.js'
import { esc, getValue, inspector, tabInfo } from './inspector.js'
import { StudioScene } from './scene.js'
import { rasterize } from './raster.js'
import { binarySTL, download, filename, renderPDF, threeMF } from './export.js'
import { installFont, loadFont, loadLogo } from './import.js'

const $=s=>document.querySelector(s)
const $$=s=>[...document.querySelectorAll(s)]
const initial=()=>structuredClone(defaults)
const storageKey='keychain-studio/project-v1'
const colorRe=/^#[a-f0-9]{6}$/i
const assetRe=/^data:[a-z0-9.+/-]*;base64,[A-Za-z0-9+/=]+$/i
const lookup={shape:Object.keys(shapes),font:fonts,icon:['none',...Object.keys(icons)],textMode:Object.keys(modes),artMode:Object.keys(modes),eye:Object.keys(eyePositions),mount:Object.keys(mounts),placement:['left','right','above','only'],align:['left','center','right'],area:Object.keys(printerProfiles).map(Number),nozzle:[nozzleSize]}
const bounds={width:[15,200],height:[12,150],radius:[0,25],padding:[2,16],base:[1.2,12],scale:[50,150],size:[2,36],eyeX:[-40,40],eyeY:[-40,40],artX:[-35,35],artY:[-35,35],contourMargin:[0,5],textOutlineMargin:[1.2,10],backSize:[2,36],backTracking:[-.5,5],backX:[-35,35],backY:[-35,35],backAngle:[-180,180],backDepth:[.1,2],subsize:[2,20],tracking:[-.5,5],leading:[0,12],x:[-35,35],y:[-35,35],angle:[-180,180],relief:[.2,4],artRelief:[.2,4],iconSize:[3,70],threshold:[1,254],hole:[2.5,12],wall:[2.5,8],border:[.4,5],rim:[.2,3],bevel:[0,2],layer:[.08,.4]}
function normalize(value){
  const result=initial()
  for(const [key,fallback] of Object.entries(defaults)){
    const v=value?.[key]
    if(key==='details')result.details=normalizeDetails(v)
    else if(key==='colors') {
      if(Array.isArray(v)&&v.length===4&&v.every(c=>typeof c==='string'&&colorRe.test(c))) result.colors=v
    } else if(lookup[key]) {
      if(lookup[key].includes(v)) result[key]=v
    } else if(typeof v===typeof fallback){
      if(typeof v==='number'&&Number.isFinite(v)&&bounds[key]){
        result[key]=Math.min(bounds[key][1],Math.max(bounds[key][0],v))
      } else if(typeof v==='boolean') result[key]=v
      else if(typeof v==='string') {
        if(key==='logo'||key==='contour'||key==='customFont') {
          if(v.length<5_000_000&&assetRe.test(v)&&(key==='customFont'||v.startsWith('data:image/png;'))) result[key]=v
        } else result[key]=v.slice(0,['logoName','contourName'].includes(key)?150:key==='name'?72:44)
      }
    }
  }
  if(value?.area===300||value?.area===350) result.area=260
  if(value?.artX===undefined) result.artX=result.x
  if(value?.artY===undefined) result.artY=result.y
  if(value?.backSize===undefined) result.backSize=result.size
  if(value?.backTracking===undefined) result.backTracking=result.tracking
  return result
}
let p=initial()
const themes={
  dark:['Ciemny','moon','Studio z zielonym akcentem'],
  light:['Jasny','sun','Jasne tło, granat, błękit i fiolet'],
  navy:['Granatowy','layers','Granat, błękit i fioletowe poświaty'],
}
const themeKey='keychain-studio/theme-v2'
let theme='light'
try {
  p=normalize(JSON.parse(window.studioSaved ?? localStorage.getItem(storageKey)))
  p.colors=restorePalette(p.colors)
} catch {}
try {
  const saved=window.studioTheme ?? localStorage.getItem(themeKey)
    ?? (localStorage.getItem('keychain-studio/theme')==='navy' ? 'navy' : null)
  if(Object.hasOwn(themes,saved)) theme=saved
} catch {}
let fitFactors=[1,1],unplacedText=false,bodySize=null
let printDiagnostics={thin:false,missingWall:false}
let tab=0,limit=null,grid=true,model,scene,latest=0,ready=0,timer,view='iso',first=true,exportBusy=false,meshError='',clipCount=0
let history=[p],cursor=0,historyTimer,toastTimer
const app=$('#app')
const tool=(icon,label,action,cls='')=>`<button type="button" class="icon-button ${cls}" data-action="${action}" title="${label}" aria-label="${label}">${svg(icon)}</button>`
app.innerHTML=`
<header class="topbar">
  <div class="brand"><span class="brand-icon">${svg('cube',23)}</span><div><strong>Keychain<span> Studio</span></strong><small>3D DESIGN EDITOR</small></div></div>
  <div class="project-title"><label for="project-name">Projekt</label><input id="project-name" maxlength="72" data-key="name" value="${esc(p.name)}" aria-label="Nazwa projektu" placeholder="Nazwa projektu"></div>
  <div class="top-actions">
    <button class="button template-button" data-action="templates">${svg('layers',17)}<span>Szablony</span></button>
    <div class="history-buttons">${tool('undo','Cofnij (⌘/Ctrl+Z)','undo')}${tool('redo','Ponów (⌘/Ctrl+Shift+Z)','redo')}</div>
    ${tool('layers','Produkcja seryjna','series')}
    ${tool('sun','Zmień motyw','theme')}
    <div class="export-split"><button data-action="stl" class="primary">${svg('download',17)}<span>Eksportuj STL</span></button><button class="primary split" title="Inne formaty eksportu" aria-label="Inne formaty eksportu" data-action="formats">${svg('down',16)}</button></div>
  </div>
</header>
<main class="workspace">
  <section class="viewport" aria-label="Obszar roboczy">
    <div class="stage" id="stage"></div>
    <div class="face-tools" aria-label="Edycja powierzchni"><button class="button" data-action="edit-front">Przód</button><button class="button" data-action="edit-back">Spód</button><label hidden><span class="sr-only">Przeciągany element</span><select id="drag-target"><option value="text">Napis</option><option value="graphic">Grafika</option><option value="eye">Oczko</option></select></label></div>
    <div class="face-guides" aria-hidden="true" hidden><i></i><i></i></div>
    <div class="workspace-label"><span class="status-dot" id="status-dot"></span><span>Podgląd 3D</span><span class="divider"></span><span id="stage-state" aria-live="polite">Budowanie modelu</span></div>
    <div class="view-pad" aria-label="Widoczność i orientacja">
      ${tool('grid','Siatka stołu','grid','on')}${tool('camera','Zapisz render','render')}${tool('panel','Zwiń lub rozwiń inspektor','panel')}
    </div>
    <div class="scene-error" id="scene-error" hidden></div>
    <aside class="spec">
      <div class="spec-head"><span>${svg('cube',16)}Specyfikacja modelu</span><button class="ghost" data-action="spec" aria-label="Zwiń lub rozwiń specyfikację">${svg('down',16)}</button></div>
      <div id="spec-body"></div>
    </aside>
    <div class="axis" aria-hidden="true"><svg width="59" height="55" viewBox="0 0 59 55"><path d="M29 34V8" stroke="#81b9ff"/><path d="m29 34 23 11" stroke="#f194a0"/><path d="M29 34 7 45" stroke="#8bdbaa"/><circle cx="29" cy="34" r="3" fill="#9aaca4"/><text x="25" y="7" fill="#81b9ff">Z</text><text x="52" y="48" fill="#f194a0">X</text><text x="0" y="48" fill="#8bdbaa">Y</text></svg></div>
    <div class="viewport-tools" aria-label="Ustawienia kamery">
      ${tool('cube','Izometria','view-iso','on')}${tool('top','Z góry','view-top')}${tool('side','Z boku','view-side')}${tool('eye','Obejrzyj spód','view-back')}${tool('target','Zbliżenie na detal','view-detail')}<span></span>${tool('reset','Reset kamery','camera-reset')}
    </div>
    <div class="orientation-tip">${svg('mouse',14)} Obrót <b>·</b> Scroll do zbliżenia</div>
  </section>
  <aside class="inspector" aria-label="Inspektor właściwości">
    <div class="inspector-top"><div><span class="panel-icon">${svg('settings',19)}</span><h1>Inspektor</h1></div>${tool('more','Pliki projektu i reset','project-menu')}</div>
    <nav class="tabs" id="tabs" aria-label="Zakładki inspektora"></nav>
    <div class="inspector-scroller"><div class="tab-title" id="tab-title"></div><div id="fields"></div></div>
    <div class="inspector-foot"><button type="button" class="quiet" data-action="open-project">${svg('folder',14)} Otwórz projekt</button><button type="button" class="quiet" data-action="save-project">${svg('download',14)} Zapisz projekt</button></div>
  </aside>
</main>
<footer class="statusbar"><span>${svg('layers',13)} FDM <i></i> <span id="bed-status">Stół 220 × 220 mm</span></span><span id="mesh-status">Sprawdzanie geometrii</span><span>Jednostki <b>mm</b></span></footer>
<dialog id="dialog"></dialog>
<div class="toast" id="toast" role="status" hidden></div>
<input id="project-file" hidden type="file" accept=".json,.keychain,application/json">
`

function showToast(message,warning=false){
  const el=$('#toast')
  el.textContent=message
  el.classList.toggle('warning',warning)
  el.hidden=false
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>{el.hidden=true},5200)
}
function report(message) {
  const el=$('#scene-error')
  el.hidden=!message
  el.textContent=message
}
try {scene=new StudioScene($('#stage'),report)}
catch {report('Podgląd wymaga WebGL 2. Generowanie i eksport modelu nadal działają.')}
function localGeometry() {
  const handle = createMeshSession(data=>receiveGeometry({data}))
  return {postMessage: data=>setTimeout(()=>handle(data),0)}
}
let worker
try {
  worker=new MeshWorker()
  worker.onmessage=receiveGeometry
  worker.addEventListener('error',event=>{
    event.preventDefault()
    worker.terminate()
    worker=localGeometry()
    exportBusy=false
    schedule()
  },{once:true})
} catch {
  worker=localGeometry()
}
function failBuild(message) {
  meshError=message
  $('#stage-state').textContent='Błąd geometrii'
  $('#status-dot').className='status-dot bad'
  updateSpecs()
  showToast(message,true)
}
function schedule() {
  const id=++latest
  const snapshot=p
  meshError=''
  $('#stage-state').textContent='Przeliczanie…'
  $('#status-dot').className='status-dot pending'
  clearTimeout(timer)
  timer=setTimeout(async()=>{
    try {
      await installFont(snapshot.customFont)
      if(id!==latest)return
      const input=await rasterize(snapshot)
      if(id!==latest)return
      const {body,hole,collar,keepEye,outline,inner,bevels,safe,rearSafe,text,graphic,rear}=input
      worker.postMessage({id,kind:'build',input},[body,hole,collar,keepEye,outline,inner,...bevels,safe,rearSafe,text,graphic,rear,...input.details.map(item=>item.mask)].map(m=>m.buffer))
    } catch(error){if(id===latest) failBuild(error.message)}
  },85)
  enableExports()
}
function receiveGeometry({data}) {
  if(data.kind==='parts') {
    exportBusy=false
    if(data.id===latest && data.meshes) {
      try {
        const file=threeMF(data.meshes,p)
        download(file,filename(p,model.dims)+'.3mf','model/3mf')
        showToast('Wyeksportowano model 3MF.')
      } catch(error){showToast(error.message,true)}
    } else if(data.error) showToast(data.error,true)
    enableExports()
    return
  }
  if(data.id!==latest)return
  if(data.error){failBuild(data.error);return}
  model=data.mesh
  clipCount=data.clipped
  printDiagnostics=data.diagnostics
  fitFactors=data.fit??[1,1]
  unplacedText=data.unplaced
  bodySize=data.bodySize
  ready=data.id
  meshError=model.issue
  scene?.setModel(model,projectColors(p),limit)
  if(first){scene?.fit(view);first=false}
  $('#stage-state').textContent=meshError?'Sprawdź model':'Na żywo'
  $('#status-dot').className='status-dot'+(meshError?' bad':'')
  if(tab===3) {
    const range=$('#layer')
    const max=layerCount()
    if(range){range.max=max;range.value=limit===null?max:Math.min(max,Math.ceil(limit/p.layer));updateLayer()}
  }
  updateSpecs()
}
function layerCount(){return model?Math.max(1,Math.ceil((model.dims[5]-model.dims[2])/p.layer-1e-5)):1}
const pl=(value,digits=1)=>value.toLocaleString('pl-PL',{minimumFractionDigits:digits,maximumFractionDigits:digits})
function updateSpecs() {
  const refreshed=model&&ready===latest
  const dims=refreshed?model.dims:null
  const dimsText=dims?[0,1,2].map(i=>pl(dims[i+3]-dims[i])).join(' × '):'—'
  const scale=p.scale/100
  const planes=dims&&dims[5]>p.base*scale+0.06
  const pause=planes?Math.floor(p.base*scale/p.layer+1e-6)+1:null
  const notices=[]
  if(meshError) notices.push(meshError)
  if(refreshed&&!meshError) {
    if(p.eye!=='none'&&p.wall*scale<2.5-1e-4) notices.push('Ścianka oczka po skalowaniu ma mniej niż 2,5 mm.')
    if(printDiagnostics.missingWall) notices.push('Otwór wychodzi poza obrys zadanego oczka. Powiększ bazę lub wybierz ucho zewnętrzne.')
    if(p.frame&&p.border*scale<p.nozzle*2) notices.push('Ramka jest węższa niż dwie szerokości dyszy.')
    if(printDiagnostics.thin||(p.text&&p.size*scale<p.nozzle*10)||(p.sub&&p.subsize*scale<p.nozzle*8)||(p.logo&&p.iconSize*scale<p.nozzle*16)) notices.push('Sprawdź cienkie detale w podglądzie ścieżek slicera.')
    if(fitFactors.some(f=>f<1)) notices.push(`Dopasowanie tekstu · przód ${Math.round(fitFactors[0]*100)}%, spód ${Math.round(fitFactors[1]*100)}%.`)
    if((p.text&&p.size*fitFactors[0]*scale<p.nozzle*10)||(p.reverse&&p.back&&p.backSize*fitFactors[1]*scale<p.nozzle*10)) notices.push('Drobny napis: sprawdź ścieżki druku w slicerze.')
    if(unplacedText) notices.push('Napis nie mieści się w obrysie przy bieżącym położeniu.')
    if(clipCount>24) notices.push('Część treści przycięto przy krawędzi lub oczku.')
    if(dims[3]-dims[0]>p.area||dims[4]-dims[1]>p.area) notices.push('Model jest większy niż wybrany stół.')
  }
  $('#spec-body').innerHTML=`<strong class="dimensions">${dimsText}<small>mm</small></strong>
    <div class="stat-grid"><div><span>Waga PLA</span><b>${dims?pl(model.volume*.00124,2)+' g':'—'}</b></div><div><span>Warstwy</span><b>${dims?layerCount():'—'}</b></div></div>
    <div class="pause"><span>Zmiana koloru</span><b>${pause?`Warstwa ${pause} · Z ${pl(p.base*scale,2)} mm`:'—'}</b></div>
    ${notices.length?`<div class="spec-warning">${svg('info',14)}<span>${esc(notices[0])}${notices.slice(1).map(n=>`<br>${esc(n)}`).join('')}</span></div>`:''}`
  $('#mesh-status').textContent=meshError?'Model wymaga korekty':refreshed?'Siatka szczelna · Z = 0':'Sprawdzanie geometrii'
  $('#bed-status').textContent=`Stół ${p.area} × ${p.area} mm`
  enableExports()
}
function enableExports(){
  for(const el of $$('[data-action="stl"],[data-action="3mf"]')) el.disabled=Boolean(!model||ready!==latest||meshError||exportBusy)
}
function setTheme(remember=false){
  document.documentElement.dataset.theme=theme
  const button=$('[data-action="theme"]')
  button.innerHTML=svg(themes[theme][1])
  button.title='Motyw: '+themes[theme][0]
  if(remember){
    try{localStorage.setItem(themeKey,theme)}catch{}
    window.webkit?.messageHandlers?.theme?.postMessage(theme)
  }
  scene?.grid(p.area,grid,theme)
}
function panel(){
  $('#tabs').innerHTML=tabInfo.map(([icon,name],i)=>`<button class="${tab===i?'active':''}" aria-pressed="${tab===i}" data-tab="${i}">${svg(icon,17)}${name}</button>`).join('')
  $('#tab-title').innerHTML=`<h2>${tabInfo[tab][2]}</h2><p>${tabInfo[tab][3]}</p>`
  $('#fields').innerHTML=inspector(tab,p,model,limit)
}
function refreshPanel(){
  const scroller=$('.inspector-scroller')
  const scroll=scroller.scrollTop
  const open=$$('details').map(e=>e.open)
  panel()
  $$('details').forEach((e,i)=>e.open=Boolean(open[i]))
  scroller.scrollTop=scroll
}
function syncHistory(){
  $('[data-action="undo"]').disabled=cursor===0&&p===history[0]
  $('[data-action="redo"]').disabled=cursor>=history.length-1
  const saved=JSON.stringify(p)
  try{localStorage.setItem(storageKey,saved)}catch{}
  window.webkit?.messageHandlers?.autosave?.postMessage(saved)
}
function commit(){
  clearTimeout(historyTimer)
  if(history[cursor]!==p){
    history=history.slice(0,cursor+1)
    history.push(p)
    if(history.length>45)history.shift()
    cursor=history.length-1
  }
  syncHistory()
}
function apply(next,repaint=false,immediate=false){
  const keys=Object.keys(next).filter(k=>p[k]!==next[k])
  if(!keys.length&&!repaint)return
  p={...p,...next}
  if(repaint) refreshPanel()
  if(keys.includes('name')&&document.activeElement!==$('#project-name')) $('#project-name').value=p.name
  if(keys.some(k=>!['name','colors','layer','area'].includes(k))) {
    limit=null
    schedule()
  } else {
    scene?.style(projectColors(p),limit)
    if(tab===3&&keys.includes('layer')) {
      const range=$('#layer')
      range.max=layerCount()
      range.value=limit===null?range.max:Math.ceil(limit/p.layer)
      updateLayer()
    }
  }
  if(keys.includes('area')) scene?.grid(p.area,grid,theme)
  updateSpecs()
  clearTimeout(historyTimer)
  if(immediate) commit()
  else {
    $('[data-action="undo"]').disabled=false
    historyTimer=setTimeout(commit,330)
  }
}
function setProject(project){
  commit()
  first=true
  limit=null
  apply(project,true,true)
  $('#project-name').value=p.name
}
function travel(direction){
  commit()
  if(cursor+direction<0||cursor+direction>=history.length)return
  cursor+=direction
  limit=null
  p=history[cursor]
  $('#project-name').value=p.name
  refreshPanel()
  scene?.grid(p.area,grid,theme)
  schedule()
  syncHistory()
}
function updateLayer(){
  const range=$('#layer')
  if(!range)return
  const max=layerCount()
  const i=Math.min(max,+range.value)
  limit=i===max?null:i*p.layer
  $('#layer-count').textContent=`${i} / ${max}`
  $('#layer-z').textContent=pl(limit??model?.dims[5]??0,2)+' mm'
  scene?.style(projectColors(p),limit)
}
const dialog=$('#dialog')
const showDetails=editDetails({dialog,showDialog,getProject:()=>p,apply,loadLogo,toast:showToast})
const makeGeometry=input=>new Promise((resolve,reject)=>{
  let engine
  const finish=data=>data.error?reject(new Error(data.error)):resolve(data)
  try {engine=new MeshWorker()} catch {createMeshSession(finish)({kind:'series',input});return}
  engine.onmessage=({data})=>{engine.terminate();finish(data)}
  engine.onerror=event=>{event.preventDefault();engine.terminate();createMeshSession(finish)({kind:'series',input})}
  engine.postMessage({kind:'series',input})
})
const productionUI=production({dialog,showDialog,getProject:()=>p,normalize,setProject,makeGeometry,toast:showToast})
function showDialog(title,content){
  dialog.innerHTML=`<div class="dialog-head"><h2>${title}</h2>${tool('x','Zamknij','close')}</div>${content}`
  if(!dialog.open)dialog.showModal()
  enableExports()
}
function showThemes() {
  showDialog('Motyw wyglądu',`<div class="dialog-list theme-list">${Object.entries(themes).map(([id,[label,icon,description]])=>
    `<button data-theme-choice="${id}" aria-pressed="${theme===id}"><span class="theme-sample ${id}">${svg(icon,18)}</span><div><strong>${label}</strong><small>${description}</small></div>${theme===id?svg('check',17):''}</button>`
  ).join('')}</div>`)
}
function renderFormats(which='all'){
  const formats=[
    ['stl','Model STL','Jedna bryła · binarny STL'],['3mf','Model 3MF','Części i kolory filamentu'],
    ['png','Render PNG','Zapis bieżącego widoku'],['jpg','Render JPG','Obraz z tłem'],['pdf','Render PDF','Widok sceny na jednej stronie'],
  ]
  showDialog(which==='render'?'Zapisz podgląd':'Eksport projektu',`<div class="dialog-list">${formats.filter((_,i)=>which==='all'||i>=2).map(([action,label,sub])=>`<button data-action="${action}"><span>${svg(iIcon(action),19)}</span><div><strong>${label}</strong><small>${sub}</small></div>${svg('arrow',17)}</button>`).join('')}</div><label class="render-opt"><input id="transparent" type="checkbox"> Przezroczyste tło PNG</label>`)
}
function iIcon(action){return ['stl','3mf'].includes(action)?'cube':'camera'}
function menu(){
  showDialog('Pliki projektu',[
    ['company-templates','layers','Szablony firmowe','Zapisz i wczytaj ustawienia klienta'],
    ['save-project','download','Zapisz plik projektu','Ustawienia, kolory, czcionka i grafika'],
    ['open-project','folder','Otwórz projekt','Wczytaj plik .keychain lub .json'],
    ['reset','reset','Przywróć ustawienia początkowe','Zmianę można cofnąć'],
  ].map(([action,icon,title,desc])=>`<button class="project-menu" data-action="${action}">${svg(icon)}<span><strong>${title}</strong><small>${desc}</small></span></button>`).join(''))
}
function templates(){
  showDialog('Szablony startowe',`<button class="button" data-action="company-templates">Szablony firmowe</button><div class="template-list">${presets.map(([label,sub,shape,settings],i)=>`<button data-preset="${i}" style="--sample:${settings.colors?.[0]||defaults.colors[0]}"><span>${svg(shape,30)}</span><div><strong>${label}</strong><small>${sub}</small></div>${svg('arrow',16)}</button>`).join('')}</div>`)
}
function exportFile(format){
  if(format==='stl'||format==='3mf'){
    if(!model||latest!==ready||meshError||exportBusy)return
    dialog.close()
    if(format==='3mf'){
      exportBusy=true
      enableExports()
      worker.postMessage({kind:'parts',id:ready})
      showToast('Przygotowywanie części do 3MF…')
    } else {
      download(binarySTL(model),filename(p,model.dims)+'.stl','model/stl')
      showToast('Wyeksportowano szczelny model STL.')
    }
    return
  }
  if(!scene||!model){showToast('Podgląd 3D jest niedostępny.',true);return}
  const source=scene.capture(format==='png'?'png':'jpg',format==='png'&&Boolean($('#transparent')?.checked))
  if(format==='pdf'){
    const c=scene.renderer.domElement
    download(renderPDF(source,c.width,c.height),filename(p)+'.pdf','application/pdf')
  } else download(source,filename(p)+'.'+format,format==='png'?'image/png':'image/jpeg')
  dialog.close()
  showToast('Zapisano render '+format.toUpperCase()+'.')
}
function saveProject(){
  download(JSON.stringify({format:'Keychain Studio',version:1,project:p},null,2),filename(p)+'.keychain','application/json')
  dialog.close()
  showToast('Zapisano edytowalny projekt.')
}

app.addEventListener('click',({target})=>{
  const button=target.closest('button')
  if(!button)return
  const {action,pick,value,tab:nextTab,preset,swatch}=button.dataset
  if(Object.hasOwn(themes,button.dataset.themeChoice)){
    theme=button.dataset.themeChoice
    setTheme(true)
    dialog.close()
    return
  }
  if(nextTab!==undefined){tab=+nextTab;panel();$('.inspector-scroller').scrollTop=0;return}
  if(pick){apply({[pick]:value},true,true);return}
  if(preset!==undefined){setProject({...initial(),...presets[preset][3]});dialog.close();showToast('Wczytano szablon.');return}
  if(swatch!==undefined){const colors=[...p.colors];colors[swatch]=value;apply({colors},true,true);return}
  if(action==='edit-front'||action==='edit-back'){
    editFace(action==='edit-front'?'front':'back')
    return
  }
  if(action?.startsWith('view-')||action==='camera-reset'){
    editFace(null)
    view=action==='camera-reset'?'iso':action.slice(5)
    scene?.fit(view)
    $$('.viewport-tools .icon-button').forEach(e=>e.classList.toggle('on',e.dataset.action==='view-'+view))
    return
  }
  const actions={
    undo:()=>travel(-1),redo:()=>travel(1),theme:showThemes,
    panel:()=>$('.workspace').classList.toggle('collapsed'),
    grid:()=>{grid=!grid;button.classList.toggle('on',grid);scene?.grid(p.area,grid,theme)},
    spec:()=>{$('#spec-body').hidden=!$('#spec-body').hidden;button.classList.toggle('rotated')},
    templates, details:showDetails, series:productionUI.showSeries, formats:()=>renderFormats(),render:()=>renderFormats('render'),
    close:()=>dialog.close(),'project-menu':menu,'save-project':saveProject,
    'open-project':()=>{dialog.close();$('#project-file').click()},
    reset:()=>{setProject(initial());dialog.close();showToast('Przywrócono ustawienia początkowe.')},
    'remove-font':()=>apply({customFont:''},true,true),
    'remove-logo':()=>apply({logo:'',logoName:''},true,true),
    'full-model':()=>{limit=null;refreshPanel();scene?.style(projectColors(p),limit)},
  }
  if(actions[action])actions[action]()
  else if(['stl','3mf','png','jpg','pdf'].includes(action))exportFile(action)
})
let activeFace=null,drag=null
function editFace(face){
  activeFace=face
  const enabled=Boolean(face&&scene)
  $('.stage').classList.toggle('face-edit',enabled)
  $('.face-guides').hidden=!enabled
  $('.face-tools label').hidden=face!=='front'||!scene
  $$('.face-tools button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.action==='edit-'+face)))
  if(!scene)return
  scene.controls.enabled=!enabled
  if(enabled){
    view=face==='back'?'back':'top'
    scene.fit(view)
    $$('.viewport-tools .icon-button').forEach(e=>e.classList.toggle('on',e.dataset.action==='view-'+view))
  }
}

if(scene){
  const canvas=scene.renderer.domElement
  const snap=(value,max)=>Math.max(-max,Math.min(max,Math.abs(value)<.55?0:Math.round(value*10)/10))
  canvas.addEventListener('pointerdown',event=>{
    if(!activeFace||event.button!==0||drag)return
    const kind=$('#drag-target').value
    if(activeFace==='back'&&(!p.reverse||!p.back)){showToast('Włącz napis na spodzie w zakładce Grafika.');return}
    if(activeFace==='front'&&kind==='graphic'&&p.icon==='none'&&!p.logo){showToast('Dodaj ikonę lub logo w zakładce Grafika.');return}
    if(activeFace==='front'&&kind==='eye'&&p.eye==='none'){showToast('Włącz oczko przed zmianą położenia.');return}
    const keys=activeFace==='back'?['backX','backY']:kind==='graphic'?['artX','artY']:kind==='eye'?['eyeX','eyeY']:['x','y']
    const z=activeFace==='back'?0:p.base*p.scale/100
    const origin=scene.pointOnFace(event,z)
    if(!origin)return
    drag={pointer:event.pointerId,origin,keys,x:p[keys[0]],y:p[keys[1]],z,back:activeFace==='back',scale:p.scale/100}
    canvas.setPointerCapture(event.pointerId)
    event.preventDefault()
  })
  canvas.addEventListener('pointermove',event=>{
    if(event.pointerId!==drag?.pointer)return
    const point=scene.pointOnFace(event,drag.z)
    if(!point)return
    const [x,y]=drag.keys
    const dx=(point.x-drag.origin.x)/drag.scale*(drag.back?-1:1)
    const dy=(point.y-drag.origin.y)/drag.scale
    apply({[x]:snap(drag.x+dx,bounds[x][1]),[y]:snap(drag.y+dy,bounds[y][1])})
    clearTimeout(historyTimer)
    syncNumber(null,x,p[x]);syncNumber(null,y,p[y])
  })
  for(const type of ['lostpointercapture','pointerup','pointercancel'])canvas.addEventListener(type,event=>{
    if(event.pointerId!==drag?.pointer)return
    drag=null
    commit()
  })
}
dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()})
function syncNumber(el,key,value){
  for(const other of $$('[data-key="'+key+'"]')){
    if(other!==el)other.value=value
    if(other.type==='range')other.style.setProperty('--progress',(value-Number(other.min))*100/(Number(other.max)-Number(other.min))+'%')
  }
}
app.addEventListener('input',({target:el})=>{
  if(el.id==='layer'){updateLayer();return}
  if(el.dataset.color!==undefined && colorRe.test(el.value)){
    const colors=[...p.colors];colors[el.dataset.color]=el.value
    apply({colors})
    el.closest('label').querySelector('small').textContent=el.value.toUpperCase()
    return
  }
  const key=el.dataset.key
  if(!key||el.tagName==='SELECT'||el.type==='checkbox'||el.type==='number')return
  const value=getValue(el)
  if(value===null)return
  syncNumber(el,key,value)
  apply({[key]:value})
})
app.addEventListener('change',async({target:el})=>{
  const key=el.dataset.key
  if(key) {
    const value=getValue(el)
    const rerender=['shape','auto','fitText','sub','textMode','icon','artMode','reverse','mount','frame','collar'].includes(key)
    if(value!==null) {
      if(el.type==='number') el.value=value
      const next=key==='font'?{font:value,customFont:''}:{[key]:value}
      if(key==='fitText'&&value&&p.shape==='pill'&&p.auto&&bodySize&&ready===latest){
        ;[next.width,next.height]=bodySize
      }
      apply(next,rerender||key==='font',true)
      syncNumber(el,key,value)
    } else el.value=p[key]
  }
  if(el.dataset.color!==undefined){commit();refreshPanel()}
  const file=el.files?.[0]
  if(!file)return
  el.value=''
  try {
    if(el.id==='project-file'){
      if(file.size>10_000_000)throw new Error('Plik projektu jest zbyt duży.')
      const data=JSON.parse(await file.text())
      if(data?.version!==1||data.format!=='Keychain Studio'||!data.project||typeof data.project!=='object'||Array.isArray(data.project))throw new Error('Wybierz projekt utworzony w Keychain Studio.')
      setProject(normalize(data.project))
      showToast('Wczytano projekt.')
    } else if(el.dataset.upload==='contour'){
      if(!/\.svg$/i.test(file.name))throw new Error('Wybierz plik SVG z przezroczystym tłem.')
      const contour=await loadLogo(file,{trim:true})
      apply({contour,contourName:file.name,shape:'contour'},true,true)
      showToast('Wczytano obrys SVG.')
    } else if(el.dataset.upload==='logo'){
      showToast('Konwertowanie grafiki…')
      const logo=await loadLogo(file)
      apply({logo,logoName:file.name},true,true)
      showToast('Grafika jest gotowa do edycji.')
    } else if(el.dataset.upload==='font'){
      apply({customFont:await loadFont(file)},true,true)
      showToast('Załadowano własną czcionkę.')
    }
  } catch(error){showToast(error.message,true)}
})
document.addEventListener('keydown',e=>{
  if(e.target.matches('input,textarea,select')||dialog.open)return
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();travel(e.shiftKey?1:-1)}
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='s'){e.preventDefault();saveProject()}
})
panel()
syncHistory()
setTheme()
updateSpecs()
schedule()

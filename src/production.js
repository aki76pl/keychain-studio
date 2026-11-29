import { printerProfiles } from './project.js'
import { strToU8,zipSync } from 'fflate'
import { esc } from './inspector.js'
import { download,filename,threeMFPlate } from './export.js'
import { installFont } from './import.js'
import { rasterize } from './raster.js'
import { numberedSeries,packPlates,parseSeries,seriesProject } from './series.js'

const storageKey='keychain-studio/templates-v1'
export function production({dialog,showDialog,getProject,normalize,setProject,makeGeometry,toast}) {
  let templates=[]
  try {
    const saved=JSON.parse(window.studioTemplates??localStorage.getItem(storageKey))
    if(Array.isArray(saved)) templates=saved.filter(item=>typeof item?.name==='string'&&item.project).slice(0,30)
  }catch{}
  let seriesText='',isCSV=false,running=false,rangeRows=null
  const inside=selector=>dialog.querySelector(selector)
  function persist(next){
    const encoded=JSON.stringify(next)
    if(encoded.length>9_000_000) throw new Error('Szablony zajmują za dużo miejsca. Zapisz duże projekty jako pliki .keychain.')
    const native=window.webkit?.messageHandlers?.templates
    if(native) native.postMessage(encoded)
    else localStorage.setItem(storageKey,encoded)
    templates=next
  }
  function showTemplates(){
    showDialog('Szablony firmowe',`
      <label class="field"><span>Nazwa szablonu</span><input id="company-template-name" maxlength="72" value="${esc(getProject().name)}"></label>
      <button class="button" data-action="company-save">Zapisz bieżący projekt jako szablon</button>
      <div class="company-templates">${templates.map(({name},i)=>`<div><button class="button" data-template-use="${i}">${esc(name)}</button><button class="quiet" data-template-remove="${i}" aria-label="Usuń szablon ${esc(name)}">Usuń</button></div>`).join('')}</div>`)
  }
  function saveTemplate(){
    const name=inside('#company-template-name').value.trim()
    if(!name)throw new Error('Wpisz nazwę szablonu.')
    if(templates.length>=30)throw new Error('Zapisano już 30 szablonów. Usuń jeden lub zapisz projekt do pliku.')
    persist([...templates,{name,project:getProject()}])
    showTemplates()
  }
  function showSeries(){
    showDialog('Produkcja seryjna',`
      <label class="field"><span>Tekst na przód · jedna pozycja w wierszu</span><textarea id="series-text" rows="6" placeholder="Anna&#10;Jan" maxlength="100000">${esc(seriesText)}</textarea></label>
      <label class="field"><span>lub CSV · kolumny przód, spód i opcjonalnie nazwa</span><input id="series-file" type="file" accept=".csv,text/csv"></label>
      <p id="series-source" class="panel-note">${rangeRows?'Numeracja · '+rangeRows.length+' sztuk.':isCSV?'Odczyt CSV. Edytuj zawartość lub wczytaj inny plik.':'Lista napisów. Ustawienia pozostałych elementów pochodzą z bieżącego projektu.'}</p>
      <details><summary>Numeracja i liczba kopii</summary>
        <label class="field"><span>Prefiks (np. POKÓJ )</span><input id="range-prefix" maxlength="36" placeholder="POKÓJ "></label>
        <div class="detail-numbers">
        <label class="field"><span>Od</span><input id="range-from" value="001" inputmode="numeric"></label>
        <label class="field"><span>Do</span><input id="range-to" value="050" inputmode="numeric"></label>
        <label class="field"><span>Kopii każdego numeru</span><input id="range-copies" type="number" value="2" min="1" max="150"></label>
        <label class="field"><span>Strona</span><select id="range-side"><option value="front">Przód</option><option value="back">Spód</option></select></label>
        </div><button class="button" data-action="series-number">Utwórz numerację</button>
      </details>
      <label class="field"><span>Stół drukarki</span><select id="series-area">${Object.entries(printerProfiles).map(([size,name])=>`<option value="${size}" ${getProject().area===Number(size)?'selected':''}>${name} · ${size} × ${size} mm</option>`).join('')}</select></label>
      <label class="field"><span>Odstęp między brelokami i od krawędzi stołu (mm)</span><input type="number" id="series-gap" min="1" max="30" step=".5" value="4"></label>
      <div class="series-buttons"><button class="button" data-action="series-list">Tryb listy</button><button class="button" data-action="series-preview">Podgląd pozycji</button><button class="primary" data-action="series-export">Eksportuj stoły 3MF</button></div>
      <p id="series-status" role="status" class="panel-note"></p><div id="series-preview"></div>`)
  }
  function rows(){
    if(rangeRows)return rangeRows
    seriesText=inside('#series-text').value
    return parseSeries(seriesText,isCSV)
  }
  function preview(){
    const items=rows()
    inside('#series-status').textContent=`Pozycji: ${items.length}. Wybierz brelok, aby otworzyć go w edytorze.`
    inside('#series-preview').innerHTML=items.map((item,i)=>`<button class="button" data-series-use="${i}">${i+1}. ${esc(item.name||item.front||item.back||'Brelok')}</button>`).join('')
  }
  async function run(){
    if(running)return
    const list=rows()
    const area=+inside('#series-area').value,gap=+inside('#series-gap').value
    packPlates([],area,gap)
    let project=getProject()
    const status=inside('#series-status')
    const button=inside('[data-action="series-export"]')
    const files={}
    const notices=[]
    let plate=[],number=0
    const flush=items=>{files[`stol-${String(++number).padStart(2,'0')}.3mf`]=threeMFPlate(items,project)}
    running=true
    button.disabled=true
    try {
      await installFont(project.customFont)
      if(project.shape==='pill'&&project.auto&&!project.fitText){
        const {w,h}=await rasterize(project)
        project={...project,width:w,height:h}
      }
      for(const [i,row] of list.entries()){
        if(!dialog.open||inside('#series-status')!==status)return
        status.textContent=`Obliczanie ${i+1} / ${list.length}…`
        await new Promise(resolve=>setTimeout(resolve,0))
        const candidate=normalize(seriesProject(project,row,i))
        try {
          const input=await rasterize(candidate)
          const result=await makeGeometry(input)
          const tooSmall=(candidate.text&&candidate.size*input.fit[0]*candidate.scale/100<candidate.nozzle*10)||(candidate.reverse&&candidate.back&&candidate.backSize*input.fit[1]*candidate.scale/100<candidate.nozzle*10)
          if(input.unplaced||result.clipped||result.diagnostics.thin||tooSmall||result.diagnostics.missingWall) notices.push(`${i+1}. ${candidate.name}: ${[input.unplaced?'napis poza obrysem':null,result.clipped?'tekst/grafika przy krawędzi':null,result.diagnostics.thin||tooSmall?'cienkie detale':null,result.diagnostics.missingWall?'za mało materiału wokół otworu':null].filter(Boolean).join(', ')}`)
          const packed=packPlates([...plate,{...result,name:candidate.name}],area,gap)
          if(packed.length===2)flush(packed.shift())
          plate=packed[0]
        }catch(error){notices.push(`${i+1}. ${candidate.name}: pominięto — ${error.message}`)}
      }
      if(!dialog.open||inside('#series-status')!==status)return
      if(plate.length)flush(plate)
      if(!number)throw new Error('Żaden model nie przeszedł kontroli geometrii. '+notices.slice(0,2).join(' '))
      const basename=filename(project)
      if(number===1&&!notices.length)download(files['stol-01.3mf'],basename+'-stol-01.3mf','model/3mf')
      else {
        if(notices.length)files['uwagi.txt']=strToU8(notices.join('\n'))
        download(zipSync(files,{level:0}),basename+'-seria.zip','application/zip')
      }
      status.textContent=`Stoły: ${number}. Uwagi do pozycji: ${notices.length}.`
      inside('#series-preview').innerHTML=notices.map(note=>`<p class="panel-note">${esc(note)}</p>`).join('')
    }finally{running=false;button.disabled=false}
  }
  async function handleClick(button){
    const {action,templateUse,templateRemove,seriesUse}=button.dataset
    try {
      if(action==='company-templates')showTemplates()
      else if(action==='company-save')saveTemplate()
      else if(action==='series')showSeries()
      else if(action==='series-number'){
        rangeRows=numberedSeries(inside('#range-prefix').value,inside('#range-from').value.trim(),inside('#range-to').value.trim(),+inside('#range-copies').value,inside('#range-side').value)
        inside('#series-source').textContent='Numeracja · '+rangeRows.length+' sztuk. Aby wrócić do wpisanej listy, wybierz Tryb listy.'
        preview()
      }
      else if(action==='series-list'){
        rangeRows=null
        seriesText=inside('#series-text').value
        isCSV=false
        inside('#series-source').textContent='Lista napisów · jedna pozycja w wierszu.'
        inside('#series-preview').replaceChildren()
      }
      else if(action==='series-preview')preview()
      else if(action==='series-export')await run()
      else if(templateUse!==undefined){setProject(normalize(templates[templateUse].project));dialog.close()}
      else if(templateRemove!==undefined){persist(templates.filter((_,i)=>i!==+templateRemove));showTemplates()}
      else if(seriesUse!==undefined){setProject(normalize(seriesProject(getProject(),rows()[+seriesUse],+seriesUse)));dialog.close()}
    }catch(error){toast(error.message,true)}
  }
  dialog.addEventListener('click',event=>{
    const button=event.target.closest('button')
    if(button) void handleClick(button)
  })
  dialog.addEventListener('change',async event=>{
    if(event.target.id!=='series-file')return
    const file=event.target.files?.[0]
    if(!file)return
    try {
      if(file.size>200_000)throw new Error('Plik CSV jest za duży.')
      const value=await file.text()
      parseSeries(value,true)
      if(!inside('#series-text'))return
      seriesText=value
      isCSV=true
      rangeRows=null
      inside('#series-text').value=value
      inside('#series-source').textContent='CSV: '+file.name
      preview()
    }catch(error){toast(error.message,true)}
    finally{event.target.value=''}
  })
  return {showSeries,showTemplates}
}

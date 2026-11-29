import { esc } from './inspector.js'
export const detailDefaults={kind:'text',side:'front',text:'',image:'',size:8,x:0,y:0,angle:0,color:'#315bc3'}
export function normalizeDetails(entries) {
  if(!Array.isArray(entries))return []
  return entries.slice(0,12).filter(item=>item&&['text','image'].includes(item.kind)).map(item=>{
    const bounded=(key,min,max)=>Number.isFinite(item[key])?Math.max(min,Math.min(max,item[key])):detailDefaults[key]
    return {...detailDefaults,kind:item.kind,side:item.side==='back'?'back':'front',
      text:typeof item.text==='string'?item.text.slice(0,44):'',
      image:typeof item.image==='string'&&item.image.length<=1_200_000&&/^data:image\/png;base64,[a-z0-9+/=]+$/i.test(item.image)?item.image:'',
      size:bounded('size',2,70),x:bounded('x',-100,100),y:bounded('y',-75,75),angle:bounded('angle',-180,180),
      color:/^#[0-9a-f]{6}$/i.test(item.color)?item.color:detailDefaults.color}
  })
}
export const projectColors=p=>[...p.colors,...(p.details??[]).map(item=>item.color)]

export function editDetails({dialog,showDialog,getProject,apply,loadLogo,toast}) {
  const show=()=>showDialog('Warstwy detali',`
    <p class="panel-note">Każda warstwa jest płaską wkładką. Kolejne warstwy zakrywają wcześniejsze w miejscach, gdzie się nakładają.</p>
    <div class="series-buttons"><button class="button" data-detail-add="text">Dodaj napis</button><button class="button" data-detail-add="image">Dodaj grafikę</button></div>
    ${getProject().details.map((item,i)=>`
      <fieldset class="detail-fields" data-detail="${i}">
        <legend>${i+1}. ${item.kind==='text'?'Napis':'Grafika'}</legend>
        <label class="field"><span>Strona</span><select data-prop="side"><option value="front">Przód</option><option value="back" ${item.side==='back'?'selected':''}>Spód</option></select></label>
        ${item.kind==='text'
          ? `<label class="field"><span>Napis</span><input data-prop="text" maxlength="44" value="${esc(item.text)}"></label>`
          : `<label class="field"><span>${item.image?'Zmień grafikę':'Wgraj grafikę'}</span><input data-detail-image type="file" accept="image/*,.svg"></label>`}
        <div class="detail-numbers">${[['size','Rozmiar (mm)',2,70],['x','X (mm)',-100,100],['y','Y (mm)',-75,75],['angle','Obrót (°)',-180,180]].map(([key,label,min,max])=>
          `<label class="field"><span>${label}</span><input type="number" step=".1" min="${min}" max="${max}" data-prop="${key}" value="${item[key]}"></label>`).join('')}</div>
        <label class="field"><span>Kolor wkładki</span><input type="color" data-prop="color" value="${item.color}"></label>
        <button class="quiet" data-detail-remove>Usuń warstwę</button>
      </fieldset>`).join('')}`)
  function replace(details){
    const next=normalizeDetails(details)
    if(JSON.stringify({...getProject(),details:next}).length>9_000_000)throw new Error('Projekt jest zbyt duży. Użyj mniejszych grafik.')
    apply({details:next},true,true)
  }
  const indexOf=el=>Number(el.closest('[data-detail]')?.dataset.detail)
  dialog.addEventListener('click',event=>{
    const button=event.target.closest('button')
    if(!button)return
    if(button.dataset.detailAdd){
      if(getProject().details.length>=12){toast('Limit to 12 dodatkowych warstw.',true);return}
      replace([...getProject().details,{...detailDefaults,kind:button.dataset.detailAdd}]);show()
    } else if(button.hasAttribute('data-detail-remove')){
      replace(getProject().details.filter((_,i)=>i!==indexOf(button)));show()
    }
  })
  dialog.addEventListener('change',async event=>{
    const el=event.target,i=indexOf(el),key=el.dataset.prop
    const current=getProject().details[i]
    if(!current)return
    try{
      if(el.hasAttribute('data-detail-image')&&el.files?.[0]){
        const image=await loadLogo(el.files[0],{trim:true})
        if(getProject().details[i]!==current||!el.isConnected)return
        if(image.length>1_200_000)throw new Error('Wybierz grafikę o mniejszej rozdzielczości.')
        replace(getProject().details.map((item,n)=>n===i?{...item,image}:item))
        show()
      }else if(key){
        const value=el.type==='number'?el.valueAsNumber:el.value
        replace(getProject().details.map((item,n)=>n===i?{...item,[key]:value}:item))
        el.value=getProject().details[i][key]
      }
    }catch(error){toast(error.message,true)}
  })
  return show
}

import { defaults, eyePositions, fonts, icons, modes, mounts, palette, printerProfiles, shapes } from './project.js'
import { svg } from './icons.js'
export const esc=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))
const section=(label,content)=>`<section class="panel-section"><h3>${label}</h3>${content}</section>`
const field=(p,k,label,placeholder='',max=44)=>`<label class="field"><span>${label}</span><input type="text" maxlength="${max}" data-key="${k}" value="${esc(p[k])}" placeholder="${placeholder}"></label>`
const select=(p,k,label,options)=>`<label class="field"><span>${label}</span><select data-key="${k}">${Object.entries(options).map(([value,name])=>`<option value="${esc(value)}"${String(p[k])===value?' selected':''}>${esc(name)}</option>`).join('')}</select></label>`
const toggle=(p,k,label)=>`<label class="switch-row"><span>${label}</span><input type="checkbox" data-key="${k}" ${p[k]?'checked':''}><i></i></label>`
const num=(p,k,label,min,max,step=.1,unit='mm')=>`<div class="numeric"><div><label for="range-${k}">${label}</label><div class="number-wrap"><input aria-label="${label} — wartość" type="number" data-key="${k}" min="${min}" max="${max}" step="${step}" value="${p[k]}"><span>${unit}</span></div></div><input id="range-${k}" type="range" data-key="${k}" min="${min}" max="${max}" step="${step}" value="${p[k]}" style="--progress:${(p[k]-min)*100/(max-min)}%"></div>`
const choices=(p,k,options)=>`<div class="segmented" role="group">${Object.entries(options).map(([v,label])=>`<button data-pick="${k}" data-value="${v}" aria-pressed="${p[k]===v}" class="${p[k]===v?'selected':''}">${label}</button>`).join('')}</div>`
const note=text=>`<p class="panel-note">${text}</p>`
const upload=(key,label,accept)=>`<label class="upload">${svg('upload',16)}<span>${label}</span><input type="file" data-upload="${key}" accept="${accept}"></label>`
const details=(label,content)=>`<details><summary>${label}${svg('down',15)}</summary><div class="details-body">${content}</div></details>`
export const tabInfo=[
  ['box','Baza','Baza i kształt','Obrys, grubość i skala breloka'],
  ['text','Grafika','Tekst i grafika','Napisy, piktogramy i własne logo'],
  ['ring','Oczko','Oczko i wykończenie','Mocowanie i detale krawędzi'],
  ['layers','Druk','Druk i kolory','PLA, podgląd warstw i paleta'],
]
export function inspector(tab,p,model,limit) {
  if(tab===0) return section('Kształt bazy',`<div class="shape-grid">${Object.entries(shapes).map(([k,name])=>`<button type="button" data-pick="shape" data-value="${k}" aria-pressed="${p.shape===k}" class="${p.shape===k?'selected':''}">${svg(k,24)}<span>${name}</span></button>`).join('')}</div>${p.shape==='pill'&&!p.fitText?toggle(p,'auto','Dopasuj do zawartości'):''}
      ${p.shape==='contour'?upload('contour',p.contour?esc(p.contourName):'Wgraj obrys SVG','.svg,image/svg+xml')+num(p,'contourMargin','Margines obrysu',0,5,.1)+note('Użyj SVG z przezroczystym tłem. Ustaw położenie oczka w zakładce Oczko.'):''}`)
    +section('Wymiary', (p.shape==='textOutline'?num(p,'textOutlineMargin','Margines wokół liter',1.2,10,.1)+note('Baza dopasowuje się do napisu z zakładki Grafika. Rozmiar ustawiasz rozmiarem liter i skalą.'):p.shape==='pill' && p.auto && !p.fitText ? num(p,'padding','Margines wewnętrzny',2,16) : num(p,'width','Szerokość',15,200,1)+num(p,'height','Wysokość',12,150,1))
      +(!['ellipse','pill','contour','textOutline'].includes(p.shape)?num(p,'radius','Promień narożników',0,25):'')+num(p,'base','Grubość bazy',1.2,12,.2)+num(p,'scale','Skala modelu',50,150,1,'%'))
    +`<div class="print-note">${svg('info',18)}<div><strong>Profil FDM</strong><p>Creality K2 / K1C · dysza 0,4 mm · warstwa 0,2 mm</p></div></div>`
  if(tab===1) return section('Dodatkowe napisy i grafiki',`<button type="button" class="button" data-action="details">Warstwy detali (${p.details?.length??0})</button>`)+section('Typografia',field(p,'text','Napis główny','Twój napis')+field(p,'sub','Druga linia','Opcjonalnie')
    +(p.shape==='textOutline'?'':toggle(p,'fitText','Dopasuj napisy do wymiarów bazy'))+select(p,'font','Krój pisma',Object.fromEntries(fonts.map(f=>[f,f])))
    +upload('font',p.customFont?'Zmień czcionkę użytkownika':'Wgraj czcionkę TTF / OTF','.ttf,.otf,.woff,.woff2')
    +(p.customFont?'<button class="quiet" data-action="remove-font">Użyj wbudowanego kroju</button>':'')
    +select(p,'textMode','Wykończenie tekstu',modes)+num(p,'size','Rozmiar napisu',2,36,.2)
    +(p.sub?num(p,'subsize','Rozmiar drugiej linii',2,20,.2):'')
    +(p.textMode!=='cut'?num(p,'relief',p.textMode==='raised'?'Wypukłość':'Głębokość',.2,4,.2):'')
    +details('Formatowanie',choices(p,'align',{left:'W lewo',center:'Środek',right:'W prawo'})+num(p,'tracking','Odstępy między literami',-.5,5,.05)+num(p,'leading','Przerwa między liniami',0,12)+num(p,'x','Położenie X',-35,35)+num(p,'y','Położenie Y',-35,35)+num(p,'angle','Obrót',-180,180,1,'°')))
    +section('Ikona i logo',select(p,'icon','Piktogram',Object.fromEntries([['none','Bez ikony'],...Object.entries(icons).map(([k,[v]])=>[k,v])]))+upload('logo',p.logo?esc(p.logoName):'Importuj SVG, PDF lub obraz','.svg,.pdf,.png,.jpg,.jpeg,.webp,.avif,.bmp,.gif,.tif,.tiff,image/*')
      +(p.logo?'<button class="quiet" data-action="remove-logo">Usuń własne logo</button>':'')
      +(p.icon!=='none'||p.logo?select(p,'placement','Położenie grafiki',{left:'Po lewej',right:'Po prawej',above:'Nad napisem',only:'Tylko grafika'})
        +num(p,'iconSize','Szerokość grafiki',3,70,.5)+details('Położenie grafiki',num(p,'artX','Przesunięcie grafiki X',-35,35)+num(p,'artY','Przesunięcie grafiki Y',-35,35))+select(p,'artMode','Wykończenie grafiki',modes)
        +(p.artMode!=='cut'?num(p,'artRelief',p.artMode==='raised'?'Wypukłość grafiki':'Głębokość grafiki',.2,4,.2):''):'')
      +(p.logo?details('Konwersja obrazu',num(p,'threshold','Próg jasności',1,254,1,'')+toggle(p,'invert','Odwróć jasne i ciemne obszary')+note('Ciemny obszar tworzy geometrię. Przezroczyste tło pozostaje puste.')):''))
    +section('Spód breloka',toggle(p,'reverse','Dodaj napis na spodzie')+(p.reverse
      ? '<button type="button" class="quiet" data-action="view-back">Obejrzyj spód</button>'
        +field(p,'back','Napis na równi z bazą','Oznaczenie na spodzie')
        +num(p,'backSize','Rozmiar napisu na spodzie',2,36,.2)
        +num(p,'backTracking','Odstępy między literami na spodzie',-.5,5,.05)
        +num(p,'backX','Przesunięcie w poziomie',-35,35)
        +num(p,'backY','Przesunięcie w pionie',-35,35)
        +num(p,'backAngle','Obrót napisu na spodzie',-180,180,1,'°')
        +num(p,'backDepth','Głębokość wkładki od spodu',.1,2,.1)
        +note('Położenie i obrót dotyczą widoku od spodu. Wkładka pozostaje na równi z bazą, a jej głębokość nie przekracza ¼ grubości bazy.')
      : ''))
  if(tab===2) return section('Oczko na kółko',choices(p,'eye',eyePositions)+(p.eye==='none'?'':'<h4 class="mount-label">Mocowanie</h4>'+choices(p,'mount',mounts)+num(p,'hole','Średnica wewnętrzna',2.5,12,.1)+num(p,'wall','Ścianka oczka',2.5,8,.1)+toggle(p,'collar','Wzmocnij rant oczka')+details('Położenie oczka',num(p,'eyeX','Przesunięcie oczka X',-40,40)+num(p,'eyeY','Przesunięcie oczka Y',-40,40))))
    +section('Krawędzie',toggle(p,'frame','Podwyższona ramka')+(p.frame?num(p,'border','Szerokość ramki',.4,5,.1):'')+(p.frame||p.collar?num(p,'rim','Wysokość ramki / rantu',.2,3,.2):'')+num(p,'bevel','Faza górnej krawędzi',0,2,.2))
  const colorNames=['Baza','Tekst','Grafika','Ramka i rant']
  const max=model?Math.ceil((model.dims[5]-model.dims[2])/p.layer-1e-6):1
  const current=limit===null?max:Math.min(max,Math.ceil(limit/p.layer-1e-6))
  return section('Paleta filamentu',colorNames.map((name,i)=>`<div class="color-row"><label><input type="color" data-color="${i}" value="${p.colors[i]}" aria-label="${name}"><span>${name}</span><small>${p.colors[i].toUpperCase()}</small></label><div class="swatches">${palette.map(c=>`<button aria-label="${name} ${c}" title="${c}" data-swatch="${i}" data-value="${c}" style="--swatch:${c}" class="${p.colors[i]===c?'current':''}"></button>`).join('')}</div></div>`).join(''))
    +section('Parametry druku',select(p,'area','Obszar odniesienia',Object.fromEntries(Object.entries(printerProfiles).map(([size,name])=>[size,`${name} · ${size} × ${size} mm`])))+note('Dysza 0,4 mm')+num(p,'layer','Wysokość warstwy',.08,.4,.02))
    +section('Podgląd warstw',`<div class="layer-readout"><strong id="layer-count">${current} / ${max}</strong><output id="layer-z">${(limit??model?.dims[5]??0).toFixed(2)} mm</output></div><input class="layer-range" type="range" id="layer" aria-label="Widoczna warstwa" min="1" max="${max}" step="1" value="${current}"><button class="quiet" data-action="full-model">Pokaż cały model</button>`
      +note('Zmiana filamentu na jednej wysokości obejmuje wszystkie elementy tej warstwy. Użyj 3MF do osobnego przypisania kolorów.'))
}
export function getValue(input) {
  if(input.type==='checkbox') return input.checked
  if(input.type==='number'||input.type==='range'){
    if(input.value==='') return null
    return Math.min(+input.max,Math.max(+input.min,Number(input.value)))
  }
  return typeof defaults[input.dataset.key]==='number' ? Number(input.value) : input.value
}

function parseRows(text,delimiter) {
  const rows=[]
  let row=[],field='',quoted=false,closed=false
  for(let i=0;i<text.length;i++){
    const c=text[i]
    if(quoted){
      if(c==='"'&&text[i+1]==='"'){field+='"';i++}
      else if(c==='"'){quoted=false;closed=true}
      else field+=c
    } else if(c===delimiter||c==='\n'||c==='\r') {
      row.push(field.trim())
      field=''
      closed=false
      if(c!==delimiter){
        if(c==='\r'&&text[i+1]==='\n')i++
        if(row.some(Boolean)) rows.push(row)
        row=[]
      }
    } else if(c==='"'&&!field.trim()&&!closed) {field='';quoted=true}
    else if(closed&&!/\s/.test(c)) throw new Error('Sprawdź cudzysłowy w pliku CSV.')
    else field+=c
  }
  if(quoted)throw new Error('W CSV brakuje zamykającego cudzysłowu.')
  row.push(field.trim())
  if(row.some(Boolean))rows.push(row)
  return rows
}

export function parseSeries(text,isCSV=false) {
  const value=text.replace(/^\uFEFF/,'').trim()
  if(!value) throw new Error('Wpisz listę napisów lub wgraj CSV.')
  if(value.length>100_000)throw new Error('Lista jest za długa.')
  const aliases={front:['front','przod','text','napis'],back:['back','spod','tyl'],name:['name','nazwa','id']}
  let rows
  if(isCSV) {
    const header=value.split(/\r?\n/,1)[0]
    const delimiter=header.includes(';')?';':header.includes('\t')?'\t':','
    const records=parseRows(value,delimiter)
    const labels=records[0].map(s=>s.normalize('NFD').replace(/\p{M}/gu,'').replace(/ł/g,'l').toLowerCase())
    const columns=Object.fromEntries(Object.entries(aliases).map(([key,names])=>[key,labels.findIndex(label=>names.includes(label))]))
    if(columns.front<0&&columns.back<0)throw new Error('CSV potrzebuje nagłówka „przód” lub „spód”.')
    rows=records.slice(1).map(row=>Object.fromEntries(Object.entries(columns).filter(([,index])=>index>=0).map(([key,index])=>[key,row[index]??''])))
  } else rows=value.split(/\r?\n/).map(line=>line.trim()).filter(Boolean).map(front=>({front}))
  if(!rows.length||rows.length>150)throw new Error('Jedna seria musi zawierać od 1 do 150 pozycji.')
  return rows
}

export function packPlates(items,area,gap) {
  if(!Number.isFinite(gap)||gap<1||gap>30||gap*2>=area) throw new Error('Podaj odstęp od 1 do 30 mm.')
  const plates=[]
  let plate=[],x=gap,y=gap,rowHeight=0
  for(const item of items){
    const [minX,minY,,maxX,maxY]=item.dims
    const w=maxX-minX,h=maxY-minY
    if(!Number.isFinite(w+h)||w<=0||h<=0||w>area-2*gap||h>area-2*gap)throw new Error(`„${item.name}” nie mieści się na stole ${area} mm.`)
    if(x+w>area-gap){x=gap;y+=rowHeight+gap;rowHeight=0}
    if(y+h>area-gap){plates.push(plate);plate=[];x=gap;y=gap;rowHeight=0}
    plate.push({...item,offset:[x-minX,y-minY]})
    x+=w+gap
    rowHeight=Math.max(rowHeight,h)
  }
  if(plate.length)plates.push(plate)
  return plates
}

export function seriesProject(base,row,index){
  const candidate={...base,name:row.name||row.front||row.back||`Brelok ${index+1}`,fitText:true}
  if(row.front!==undefined)candidate.text=row.front
  if(row.back!==undefined){candidate.back=row.back;candidate.reverse=Boolean(row.back)}
  return candidate
}

export function numberedSeries(prefix,start,end,copies,side) {
  if(!/^\d{1,8}$/.test(start)||!/^\d{1,8}$/.test(end)||!Number.isInteger(copies)||copies<1||+end<+start)throw new Error('Podaj poprawny zakres i liczbę kopii.')
  const total=(+end-+start+1)*copies
  if(total>150)throw new Error('Jedna seria może zawierać maksymalnie 150 breloków.')
  const width=Math.max(start.length,end.length)
  return Array.from({length:total},(_,i)=>{
    const name=prefix+String(+start+Math.floor(i/copies)).padStart(width,'0')
    if(name.length>44)throw new Error('Napis może mieć maksymalnie 44 znaki.')
    return {name,[side==='back'?'back':'front']:name}
  })
}

import { projectColors } from './details.js'
import { strToU8,zipSync } from 'fflate'

const xmlEscape=s=>s.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]))
export function filename(p,dims) {
  const stem=(p.name.trim()||p.text.trim()||'brelok').normalize('NFKD').replace(/\p{Mark}/gu,'').replace(/ł/g,'l').replace(/Ł/g,'L').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,64)||'brelok'
  return dims ? `${stem}-${(dims[3]-dims[0]).toFixed(1)}x${(dims[4]-dims[1]).toFixed(1)}` : stem
}
export function download(data,name,type) {
  const embedded=typeof data==='string'&&data.startsWith('data:')
  const url=embedded?data:URL.createObjectURL(new Blob([data],{type}))
  const a=document.createElement('a')
  a.href=url
  a.download=name
  a.click()
  if(!embedded) setTimeout(()=>URL.revokeObjectURL(url),30_000)
}
export function binarySTL({positions,indices}) {
  const buffer=new ArrayBuffer(84+indices.length/3*50)
  const out=new DataView(buffer)
  new Uint8Array(buffer).set(strToU8('3D Keychain Studio | millimeters | Z-up'))
  out.setUint32(80,indices.length/3,true)
  for(let i=0;i<indices.length;i+=3) {
    const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3
    const ux=positions[b]-positions[a],uy=positions[b+1]-positions[a+1],uz=positions[b+2]-positions[a+2]
    const vx=positions[c]-positions[a],vy=positions[c+1]-positions[a+1],vz=positions[c+2]-positions[a+2]
    const normal=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx]
    const length=Math.hypot(...normal)
    let offset=84+i/3*50
    for(const value of [...normal.map(v=>v/length),...positions.subarray(a,a+3),...positions.subarray(b,b+3),...positions.subarray(c,c+3)]){
      out.setFloat32(offset,value,true)
      offset+=4
    }
  }
  return buffer
}
export function threeMF(meshes,p) {
  return threeMFPlate([{meshes,name:p.name,offset:[0,0]}],p)
}

export function threeMFPlate(items,p) {
  let nextId=2
  const objects=[]
  const roles=['Baza','Tekst','Grafika','Wykończenie',...(p.details??[]).map((_,i)=>`Warstwa ${i+1}`)]
  const colors=projectColors(p).map((c,i)=>`<base name="${roles[i]}" displaycolor="${c.toUpperCase()}FF"/>`).join('')
  const build=[]
  for(const {meshes,name,offset:[x,y]} of items){
    const parts=[]
    meshes.forEach(({positions,indices},i)=>{
      if(!indices.length) return
      const id=nextId++
      const vertices=[]
      const triangles=[]
      for(let j=0;j<positions.length;j+=3) vertices.push(`<vertex x="${positions[j].toFixed(5)}" y="${positions[j+1].toFixed(5)}" z="${positions[j+2].toFixed(5)}"/>`)
      for(let j=0;j<indices.length;j+=3) triangles.push(`<triangle v1="${indices[j]}" v2="${indices[j+1]}" v3="${indices[j+2]}"/>`)
      objects.push(`<object id="${id}" type="model" name="${roles[i]}" pid="1" pindex="${i}"><mesh><vertices>${vertices.join('')}</vertices><triangles>${triangles.join('')}</triangles></mesh></object>`)
      parts.push(`<component objectid="${id}"/>`)
    })
    const group=nextId++
    objects.push(`<object id="${group}" name="${xmlEscape(name)}" type="model"><components>${parts.join('')}</components></object>`)
    build.push(`<item objectid="${group}" transform="1 0 0 0 1 0 0 0 1 ${x.toFixed(5)} ${y.toFixed(5)} 0"/>`)
  }
  const model=`<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="pl-PL" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Title">${xmlEscape(p.name)}</metadata><resources><basematerials id="1">${colors}</basematerials>${objects.join('')}</resources><build>${build.join('')}</build></model>`
  return zipSync({
    '[Content_Types].xml':strToU8('<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'),
    '_rels/.rels':strToU8('<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'),
    '3D/3dmodel.model':strToU8(model)
  },{level:5})
}
export function renderPDF(jpeg,w,h) {
  const raw=Uint8Array.from(atob(jpeg.split(',')[1]),s=>s.charCodeAt(0))
  const width=760,height=Math.round(width*h/w)
  const content=`q ${width} 0 0 ${height} 0 0 cm /Im Do Q\n`
  const objects=[
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /XObject << /Im 4 0 R >> >> /Contents 5 0 R >>`,
    [`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${raw.length} >>\nstream\n`,raw,'\nendstream'],
    `<< /Length ${content.length} >>\nstream\n${content}endstream`,
  ]
  let length=0
  const chunks=[], offsets=[]
  const append=x=>{const c=typeof x==='string'?strToU8(x):x;chunks.push(c);length+=c.length}
  append('%PDF-1.4\n')
  objects.forEach((o,i)=>{
    offsets.push(length)
    append(`${i+1} 0 obj\n`)
    ;[o].flat().forEach(append)
    append('\nendobj\n')
  })
  const start=length
  append(`xref\n0 6\n0000000000 65535 f \n${offsets.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`)
  const bytes=new Uint8Array(length)
  let at=0
  chunks.forEach(c=>{bytes.set(c,at);at+=c.length})
  return bytes
}

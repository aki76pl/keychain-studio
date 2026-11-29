const dataURL=blob=>new Promise((resolve,reject)=>{
  const reader=new FileReader()
  reader.onload=()=>resolve(reader.result)
  reader.onerror=()=>reject(reader.error)
  reader.readAsDataURL(blob)
})
let pdfId=0
export async function loadLogo(file,{trim=false}={}) {
  if(file.size>16_000_000) throw new Error('Maksymalny rozmiar grafiki to 16 MB.')
  let source
  if(/\.pdf$/i.test(file.name)||file.type==='application/pdf') {
    if(window.webkit?.messageHandlers?.pdfImport) {
      const key=++pdfId
      const payload=(await dataURL(file)).split(',')[1]
      source=await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>{delete window.studioPDF[key];reject(new Error('Przekroczono czas odczytu PDF.'))},20000)
        ;(window.studioPDF??={})[key]=data=>{
          clearTimeout(timer)
          delete window.studioPDF[key]
          if(data) resolve(data)
          else reject(new Error('Nie udało się odczytać pierwszej strony PDF.'))
        }
        window.webkit.messageHandlers.pdfImport.postMessage({key,payload})
      })
    } else {
      const base='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/'
      let pdfjs
      try { pdfjs=await import(/* @vite-ignore */ base+'pdf.min.mjs') }
      catch { throw new Error('Import PDF w przeglądarce wymaga połączenia z serwerem PDF.js. Możesz użyć aplikacji macOS lub wgrać PNG.') }
      pdfjs.GlobalWorkerOptions.workerSrc=base+'pdf.worker.min.mjs'
      const doc=await pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}).promise
      try {
        const page=await doc.getPage(1)
        const unit=page.getViewport({scale:1})
        const viewport=page.getViewport({scale:1400/Math.max(unit.width,unit.height)})
        const canvas=document.createElement('canvas')
        canvas.width=Math.ceil(viewport.width)
        canvas.height=Math.ceil(viewport.height)
        await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise
        source=canvas.toDataURL()
      } finally {await doc.destroy()}
    }
  } else source=await dataURL(/\.svg$/i.test(file.name) && file.type!=='image/svg+xml' ? new Blob([file],{type:'image/svg+xml'}) : file)
  const image=new Image()
  image.src=source
  try { await image.decode() }
  catch {throw new Error('Plik graficzny jest uszkodzony lub ten format nie jest obsługiwany przez przeglądarkę.')}
  const scale=Math.min(1,1100/Math.max(image.width,image.height))
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(image.width*scale))
  canvas.height=Math.max(1,Math.round(image.height*scale))
  canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height)
  if(trim){
    const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
    let left=canvas.width,top=canvas.height,right=-1,bottom=-1
    for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
      if(data[(y*canvas.width+x)*4+3]<120)continue
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)
    }
    if(right<0)throw new Error('SVG nie zawiera widocznego obrysu.')
    const cropped=document.createElement('canvas')
    cropped.width=right-left+1
    cropped.height=bottom-top+1
    cropped.getContext('2d').drawImage(canvas,-left,-top)
    return cropped.toDataURL('image/png')
  }
  return canvas.toDataURL('image/png')
}
let font
let loaded=''
export async function installFont(url) {
  if(url===loaded) return
  if(url) {
    const face=new FontFace('Studio Custom',`url("${url}")`,{weight:'700'})
    await face.load()
    if(font) document.fonts.delete(font)
    document.fonts.add(face)
    font=face
  } else if(font) {
    document.fonts.delete(font)
    font=undefined
  }
  loaded=url
}
export async function loadFont(file) {
  if(file.size>2_000_000) throw new Error('Maksymalny rozmiar czcionki to 2 MB.')
  const url=await dataURL(file)
  await installFont(url)
  return url
}

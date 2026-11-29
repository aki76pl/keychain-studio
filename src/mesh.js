function resolveDiagonals(mask,w,h) {
  for(let pass=0;pass<4;pass++) {
    let changed=false
    for(let y=1;y<h-2;y++) for(let x=1;x<w-2;x++) {
      const i=y*w+x
      if(mask[i]&&!mask[i+1]&&!mask[i+w]&&mask[i+w+1]) {
        mask[i+1]=mask[i]; changed=true
      }
      if(!mask[i]&&mask[i+1]&&mask[i+w]&&!mask[i+w+1]) {
        mask[i]=mask[i+1]; changed=true
      }
    }
    if(!changed) break
  }
}
function stencilBridges(data) {
  const {p,px:w,py:h,step,body,hole,safe,keepEye,text,graphic}=data
  const cut=new Uint8Array(w*h)
  if(p.textMode!=='cut'&&p.artMode!=='cut') return cut
  for(let i=0;i<cut.length;i++) {
    if(safe[i]&&!keepEye[i]&&body[i]&&((p.textMode==='cut'&&text[i])||(p.artMode==='cut'&&graphic[i]))) cut[i]=1
  }
  const state=new Uint8Array(w*h)
  const queue=new Int32Array(w*h)
  const moves=[1,-1,w,-w]
  let end=0
  // Flood all external margins first. Interior counters surrounded by cuts remain unvisited.
  for(let i=w+1;i<cut.length-w-1;i++){
    if(body[i]&&!hole[i]&&!cut[i]&&moves.some(d=>!body[i+d])) {
      state[i]=1
      queue[end++]=i
    }
  }
  const flood=(head,mark)=>{
    for(let read=head;read<end;read++){
      const i=queue[read]
      for(const direction of moves){
        const j=i+direction
        if(!state[j]&&body[j]&&!hole[j]&&!cut[j]) {
          state[j]=mark
          queue[end++]=j
        }
      }
    }
  }
  flood(0,1)
  const half=Math.max(2,Math.ceil(Math.max(0.82,p.nozzle*2)/2/(p.scale/100)/step))
  for(let i=w+1;i<cut.length-w-1;i++){
    if(state[i]||!body[i]||hole[i]||cut[i]) continue
    const head=end
    state[i]=2
    queue[end++]=i
    flood(head,2)
    let best
    for(let v=head;v<end;v++){
      const start=queue[v]
      for(const d of moves){
        let length=1
        while(length<(best?.length??Math.ceil(8/step))&&cut[start+d*length]) length++
        if(length>1&&state[start+d*length]===1&&length<(best?.length??Infinity)) best={start,d,length}
      }
    }
    if(!best) continue
    const {start,d,length}=best
    const across=Math.abs(d)===1?w:1
    for(let n=0;n<=length;n++) for(let offset=-half;offset<=half;offset++){
      const j=start+d*n+across*offset
      if(body[j]&&!hole[j]) cut[j]=0
    }
    for(let v=head;v<end;v++) state[queue[v]]=1
  }
  return cut
}

export function slabs(data) {
  const {p,px,py,body,hole,collar,keepEye,outline,inner,bevels,safe,text,graphic,rear,rearSafe=safe,details=[]}=data
  const clampDepth = depth => Math.max(0.05,Math.min(p.base-0.8,depth))
  const recess = {text:clampDepth(p.relief),art:clampDepth(p.artRelief)}
  const backDepth=Math.min(p.backDepth,p.base/4)
  const insertDepth=Math.min(.4,p.base/4)
  const boundaries=[0,p.base]
  if(details.some(item=>item.back))boundaries.push(insertDepth)
  if(details.some(item=>!item.back))boundaries.push(p.base-insertDepth)
  const inserts=[new Uint8Array(body.length),new Uint8Array(body.length)]
  let detailClips=0
  let detailThin=false
  for(const {mask,back,material} of details){
    const area=back?rearSafe:safe
    const dest=inserts[back?0:1]
    let pixels=0,narrow=0
    const span=Math.max(1,Math.ceil(p.nozzle/(data.step*p.scale/100)))
    for(let i=0;i<mask.length;i++){
      if(!mask[i])continue
      pixels++
      if(!area[i]||keepEye[i]){detailClips++;continue}
      dest[i]=material
      if(!mask[i-span]&&!mask[i+span]&&!mask[i-span*px]&&!mask[i+span*px])narrow++
    }
    if(!pixels)detailClips+=25
    if(pixels&&narrow/pixels>.022)detailThin=true
  }
  const addBreak=(mode,depth,recessed)=>{
    if(mode==='raised') boundaries.push(p.base+depth)
    if(mode==='engraved'||mode==='flush') boundaries.push(p.base-recessed)
  }
  addBreak(p.textMode,p.relief,recess.text)
  addBreak(p.artMode,p.artRelief,recess.art)
  if(p.frame || p.collar) boundaries.push(p.base+p.rim)
  if(p.reverse && p.back) boundaries.push(backDepth)
  const bevelHeight=Math.min(p.bevel,p.base-0.8)
  bevels.forEach((_,i)=>boundaries.push(p.base-bevelHeight+i*bevelHeight/bevels.length))
  const z=[...new Set(boundaries.map(x=>+x.toFixed(4)))].sort((a,b)=>a-b)
  const layers=[]
  const cut=stencilBridges(data)
  let clipped=detailClips, missing=0, feature=0, narrow=0
  const span=Math.max(1,Math.ceil(p.nozzle/(data.step*p.scale/100)))
  for(let i=0;i<body.length;i++) {
    if(keepEye[i]&&!hole[i]&&!body[i]) missing++
    const mask=graphic[i]?graphic:text[i]?text:rear[i]?rear:null
    if(!mask) continue
    if(!(mask===rear?rearSafe[i]:safe[i])||keepEye[i]) {clipped++;continue}
    feature++
    let horizontal=1, vertical=1
    for(const d of [-1,1]) for(let n=1;n<span&&mask[i+d*n];n++) horizontal++
    for(const d of [-px,px]) for(let n=1;n<span&&mask[i+d*n];n++) vertical++
    if(horizontal<span&&vertical<span) narrow++
  }
  function thisLayer(mode,depth,recessed,color,value,below,height) {
    if(mode==='cut') return value
    if(below && height>p.base-recessed && (mode==='flush'||mode==='engraved')) return mode==='engraved' ? 0 : value ? color : 0
    if(!below && mode==='raised' && height<p.base+depth) return color
    return value
  }
  for(let k=0;k<z.length-1;k++) {
    const height=(z[k]+z[k+1])/2
    const layer=new Uint8Array(px*py)
    const below=height<p.base
    const bevelIndex=Math.floor((height-(p.base-bevelHeight))/bevelHeight*bevels.length)
    const shell=below && bevels[bevelIndex] ? bevels[bevelIndex] : body
    for(let i=0;i<body.length;i++) {
      if(hole[i]) continue
      if(below && shell[i]) {
        layer[i]=1
        if(p.reverse && rear[i] && rearSafe[i] && !keepEye[i] && height<backDepth) layer[i]=2
        if(height<insertDepth&&inserts[0][i])layer[i]=inserts[0][i]
      }
      if(!below && shell[i] && height<p.base+p.rim) {
        if(p.frame && outline[i]&&!inner[i]&&!keepEye[i] && (!bevels.length || bevels.at(-1)[i])) layer[i]=4
        if(p.collar && collar[i]) layer[i]=4
      }
      if(!safe[i]||keepEye[i]||!body[i]) continue
      if(text[i]) layer[i]=thisLayer(p.textMode,p.relief,recess.text,2,layer[i],below,height)
      if(graphic[i]) layer[i]=thisLayer(p.artMode,p.artRelief,recess.art,3,layer[i],below,height)
      if(below&&layer[i]&&height>p.base-insertDepth&&inserts[1][i])layer[i]=inserts[1][i]
      if(cut[i]) layer[i]=0
    }
    resolveDiagonals(layer,px,py)
    layers.push(layer)
  }
  return {layers,z,clipped,diagnostics:{thin:detailThin||(feature>0&&narrow/feature>0.022),missingWall:missing>8}}
}
const faces = [
  [-1,0,0,[[0,0,0],[0,0,1],[0,1,1],[0,1,0]]],
  [1,0,0,[[1,0,0],[1,1,0],[1,1,1],[1,0,1]]],
  [0,-1,0,[[0,0,0],[1,0,0],[1,0,1],[0,0,1]]],
  [0,1,0,[[0,1,0],[0,1,1],[1,1,1],[1,1,0]]],
]
export function makeMesh(data,{layers,z},selected=0,validate=true) {
  const {px:w,py:h,step,p}=data
  const scale=p.scale/100
  const verts=[], triangles=[], colors=[]
  const index=new Map()
  const gridSize=(w+1)*(h+1)
  let volume=0
  const dims=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]
  const get=(x,y,k)=>layers[k]?.[(h-1-y)*w+x] || 0
  const solid=selected ? c=>c===selected : c=>c!==0
  const vertex=(x,y,k,interior=false)=>{
    const key=!interior ? k*gridSize+y*(w+1)+x : `${x},${y},${k}`
    let i=index.get(key)
    if(i===undefined) {
      i=verts.length/3
      index.set(key,i)
      const pos=[(x-w/2)*step*scale,(y-h/2)*step*scale,z[k]*scale]
      pos.forEach((v,a)=>{dims[a]=Math.min(dims[a],v);dims[a+3]=Math.max(dims[a+3],v)})
      verts.push(...pos)
    }
    return i
  }
  const triangle=(a,b,c,material)=>{
    triangles.push(a,b,c)
    colors.push(material)
  }
  function cap(mask,k,up) {
    // Merge coplanar cells while retaining all boundary vertices shared with adjacent faces.
    for(let y=1;y<h-1;y++) for(let x=1;x<w-1;x++) {
      const c=mask[y*w+x]
      if(!c) continue
      let right=x+1
      while(right<w-1&&mask[y*w+right]===c) right++
      let end=y+1
      rows: while(end<h-1) {
        for(let col=x;col<right;col++) if(mask[end*w+col]!==c) break rows
        end++
      }
      for(let row=y;row<end;row++) mask.fill(0,row*w+x,row*w+right)
      if(right-x===1&&end-y===1) {
        const a=vertex(x,y,k),b=vertex(right,y,k),d=vertex(right,end,k),e=vertex(x,end,k)
        if(up){triangle(a,b,d,c);triangle(a,d,e,c)}
        else {triangle(a,d,b,c);triangle(a,e,d,c)}
        continue
      }
      const center=vertex((x+right)/2,(y+end)/2,k,true)
      const boundary=[]
      for(let col=x;col<right;col++) boundary.push(vertex(col,y,k))
      for(let row=y;row<end;row++) boundary.push(vertex(right,row,k))
      for(let col=right;col>x;col--) boundary.push(vertex(col,end,k))
      for(let row=end;row>y;row--) boundary.push(vertex(x,row,k))
      boundary.forEach((a,i)=>{
        const b=boundary[(i+1)%boundary.length]
        if(up) triangle(center,a,b,c)
        else triangle(center,b,a,c)
      })
    }
  }
  for(let k=0;k<layers.length;k++) {
    const top=new Uint8Array(w*h),bottom=new Uint8Array(w*h)
    for(let y=1;y<h-1;y++) for(let x=1;x<w-1;x++) {
      const c=get(x,y,k)
      if(!solid(c)) continue
      volume+=(z[k+1]-z[k])*step*step*scale**3
      if(!solid(get(x,y,k+1))) top[y*w+x]=c
      if(!solid(get(x,y,k-1))) bottom[y*w+x]=c
      for(let side=0;side<4;side++) {
        const [dx,dy,dk,corners]=faces[side]
        if(solid(get(x+dx,y+dy,k+dk))) continue
        const [a,b,c1,d]=corners.map(([ox,oy,ok])=>vertex(x+ox,y+oy,k+ok))
        triangle(a,b,c1,c);triangle(a,c1,d,c)
      }
    }
    cap(bottom,k,false)
    cap(top,k+1,true)
  }
  const positions=Float32Array.from(verts)
  const indices=Uint32Array.from(triangles)
  const materials=Uint8Array.from(colors)
  return {positions,indices,materials,volume,dims,issue: validate && indices.length ? verify(positions,indices,selected===0) : ''}
}

export function verify(positions,indices,requireConnected=true) {
  const n=positions.length/3
  const edges=new Map()
  const parent=Int32Array.from({length:n},(_,i)=>i)
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i}
  const vertices=new Int32Array(n)
  const facesByRoot=new Map()
  function edge(a,b) {
    const key=Math.min(a,b)*n+Math.max(a,b)
    const sign=a<b?1:-1
    const prior=edges.get(key)
    if(prior===undefined) edges.set(key,sign)
    else if(prior===-sign) edges.set(key,0)
    else throw new Error('Krawędź współdzielona przez nieprawidłową liczbę ścian.')
  }
  try {
    for(let i=0;i<indices.length;i+=3) {
      const [a,b,c]=indices.subarray(i,i+3)
      edge(a,b);edge(b,c);edge(c,a)
      vertices[a]++;vertices[b]++;vertices[c]++
      parent[root(b)]=root(a);parent[root(c)]=root(a)
    }
  } catch(error) {return error.message}
  for(const value of edges.values()) if(value!==0) return 'Siatka ma otwartą krawędź.'
  // A closed fan must surround every vertex. Separate fans touching only at a vertex are invalid.
  const links=Array.from({length:n},()=>[])
  for(let i=0;i<indices.length;i+=3) {
    const a=indices[i],b=indices[i+1],c=indices[i+2]
    links[a].push(b,c);links[b].push(c,a);links[c].push(a,b)
  }
  for(let v=0;v<n;v++) {
    const link=links[v]
    if(!link.length) continue
    let visited=0, next=link[0]
    do {
      let j=0
      while(j<link.length&&link[j]!==next) j+=2
      if(j===link.length) return 'Nieciągły wierzchołek siatki.'
      next=link[j+1]
      visited++
    } while(next!==link[0]&&visited<=vertices[v])
    if(visited!==vertices[v]) return 'Dwie powierzchnie stykają się tylko w wierzchołku.'
    const r=root(v)
    facesByRoot.set(r,true)
  }
  if(requireConnected&&facesByRoot.size>1) return 'Model ma rozdzielone powierzchnie. Sprawdź przelotowy tekst i połączenie oczka.'
  return ''
}

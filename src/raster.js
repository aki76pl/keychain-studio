import { mountProfile } from './mount.js'
import { joinTextOutline,outlineAnchor,signedDistance } from './contour.js'
import { icons } from './project.js'

const canvas = document.createElement('canvas')
const ctx = canvas.getContext('2d', {willReadFrequently:true})
const step = 0.14

function typeface(p, size) {
  return `bold ${size * 24}px "${p.customFont ? 'Studio Custom' : p.font}", sans-serif`
}
function textLine(p, value, size) {
  ctx.font = typeface(p, size)
  const glyphs = [...value]
  const item = ctx.measureText(value)
  const spaced = glyphs.reduce((sum,g) => sum+ctx.measureText(g).width/24, 0) + Math.max(0,glyphs.length-1)*p.tracking
  return {glyphs, width: p.tracking ? spaced : item.width/24, cap:size, value, size}
}
function bodyPath(p, w, h, inset=0) {
  w -= inset*2
  h -= inset*2
  if (w<=0 || h<=0) return
  const r = Math.min(w/2,h/2, p.shape==='pill' ? h/2 : Math.max(0,p.radius-inset))
  ctx.beginPath()
  if (p.shape==='ellipse') ctx.ellipse(0,0,w/2,h/2,0,0,Math.PI*2)
  else if (p.shape==='rounded' || p.shape==='pill') ctx.roundRect(-w/2,-h/2,w,h,r)
  else {
    const vertices = {
      hex:[[-.5,0],[-.27,-.5],[.27,-.5],[.5,0],[.27,.5],[-.27,.5]],
      oct:[[-.5,-.23],[-.23,-.5],[.23,-.5],[.5,-.23],[.5,.23],[.23,.5],[-.23,.5],[-.5,.23]],
      tag:[[-.5,-.26],[-.34,-.5],[.5,-.5],[.5,.5],[-.34,.5],[-.5,.26]],
      shield:[[-.5,-.5],[.5,-.5],[.46,.13],[.25,.37],[0,.5],[-.25,.37],[-.46,.13]],
    }[p.shape].map(([x,y])=>[x*w,y*h])
    const radius = Math.min(r,Math.min(w,h)*0.15)
    vertices.forEach((point,i) => {
      const next = vertices[(i+1)%vertices.length]
      if (!i) ctx.moveTo((point[0]+vertices.at(-1)[0])/2,(point[1]+vertices.at(-1)[1])/2)
      ctx.arcTo(...point,...next,radius)
    })
    ctx.closePath()
  }
  ctx.fill()
}
function circle(x,y,r) {
  if (r<=0) return
  ctx.beginPath()
  ctx.arc(x,y,r,0,Math.PI*2)
  ctx.fill()
}
function drawLine(p,line,x,y,width) {
  ctx.font=typeface(p,line.size)
  ctx.textBaseline='alphabetic'
  const offset = p.align==='left'? 0 : p.align==='right' ? width-line.width : (width-line.width)/2
  x += offset
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(1/24,1/24)
  if (!p.tracking) ctx.fillText(line.value,0,0)
  else {
    let position=0
    for (const g of line.glyphs) {
      ctx.fillText(g,position,0)
      position+=ctx.measureText(g).width+p.tracking*24
    }
  }
  ctx.restore()
}

let images = new Map()
export async function rasterize(p) {
  const sources=[...new Set([p.logo,p.shape==='contour'?p.contour:'',...(p.details??[]).map(item=>item.image)].filter(Boolean))]
  for(const source of [...images.keys()]) if(!sources.includes(source)) images.delete(source)
  for(const source of sources) {
    if(images.has(source)) continue
    const image = new Image()
    image.src = source
    await image.decode()
    images.set(source,image)
  }
  const image = images.get(p.logo)
  const contour = images.get(p.contour)
  if(p.shape==='contour'&&!contour) throw new Error('Wgraj obrys SVG w zakładce Baza.')
  const main=textLine(p,p.text,p.size)
  const sub=textLine(p,p.sub,p.subsize)
  const backStyle={...p,tracking:p.backTracking,align:'center'}
  const back=textLine(backStyle,p.back,p.backSize)
  const rowWidth=Math.max(main.width,sub.width)
  const rowHeight=(p.text ? p.size : 0)+(p.sub ? p.subsize+(p.text ? p.leading : 0) : 0)
  const art=Boolean(icons[p.icon] || image)
  const artW=p.iconSize
  const artH=image ? artW*image.height/image.width : artW
  const vertical=p.placement==='above'
  const textOutline=p.shape==='textOutline'
  const only=p.placement==='only' && art && !textOutline
  const gap=art && rowWidth && !only ? 2.4 : 0
  const contentW=only ? artW : art ? vertical ? Math.max(rowWidth,artW) : rowWidth+artW+gap : rowWidth
  const contentH=only ? artH : art ? vertical ? rowHeight+artH+gap : Math.max(rowHeight,artH) : rowHeight
  const side=p.eye==='left'?-1:p.eye==='right'?1:0
  const top=p.eye==='top'
  const reserve=!textOutline && p.eye!=='none' && p.mount==='inside' ? p.hole+p.wall*2 : 0
  if(textOutline&&!p.text.trim()&&!p.sub.trim())throw new Error('Wpisz napis w zakładce Grafika, aby utworzyć obrys.')
  const angle=p.angle*Math.PI/180
  const textW=Math.max(rowWidth,1)+Math.max(p.size,p.subsize)*.7
  const textH=rowHeight+Math.max(p.size,p.subsize)*.7
  const margin=textOutline?p.textOutlineMargin:0
  const rotatedW=textW*Math.abs(Math.cos(angle))+textH*Math.abs(Math.sin(angle))
  const rotatedH=textW*Math.abs(Math.sin(angle))+textH*Math.abs(Math.cos(angle))
  const w=textOutline ? rotatedW+2*(margin+Math.abs(p.x)) : p.shape==='pill' && p.auto && !p.fitText ? Math.min(200,Math.max(19,contentW+p.padding*2+Math.abs(p.x)*2+(side ? reserve : 0))) : p.width
  const h=textOutline ? rotatedH+2*(margin+Math.abs(p.y)) : p.shape==='pill' && p.auto && !p.fitText ? Math.min(150,Math.max(15,contentH+p.padding*2+Math.abs(p.y)*2+(top ? reserve : 0))) : p.height
  const radius=p.hole/2+p.wall
  const eye=p.eye!=='none'
  const external=p.mount!=='inside'
  const collarWidth=Math.min(1.15,p.wall*0.52)
  const eyeInset=external?-(radius-Math.min(p.wall*.85,2.5)):radius+.24
  const originX=side*(w/2-eyeInset)
  const originY=top?-h/2+eyeInset:0
  const contentX=-side*reserve/2
  const contentY=top?reserve/2:0
  let eyeX=originX+p.eyeX
  let eyeY=originY-p.eyeY
  const eyeRoom=textOutline&&eye?radius*2+Math.max(Math.abs(p.eyeX),Math.abs(p.eyeY)):0
  const {halfX,halfY,corner}=mountProfile(p.mount,radius,Boolean(side))
  const px=Math.ceil((2*Math.max(w/2+4+eyeRoom,eye?Math.abs(eyeX)+halfX:0)+2)/step)
  const py=Math.ceil((2*Math.max(h/2+4+eyeRoom,eye?Math.abs(eyeY)+halfY:0)+2)/step)
  if(px*py>2_400_000)throw new Error('Obrys jest za duży. Zmniejsz rozmiar napisu lub obrót.')
  canvas.width=px
  canvas.height=py
  const getMask=(draw,threshold=120) => {
    ctx.setTransform(1,0,0,1,0,0)
    ctx.clearRect(0,0,px,py)
    ctx.setTransform(1/step,0,0,1/step,px/2,py/2)
    ctx.fillStyle='#000'
    ctx.globalCompositeOperation='source-over'
    draw()
    const data=ctx.getImageData(0,0,px,py).data
    const out=new Uint8Array(px*py)
    for (let i=0;i<out.length;i++) out[i]=data[i*4+3]>threshold ? 1 : 0
    return out
  }
  function drawMount() {
    ctx.beginPath()
    if(corner) ctx.roundRect(eyeX-halfX,eyeY-halfY,halfX*2,halfY*2,corner)
    else ctx.ellipse(eyeX,eyeY,halfX,halfY,0,0,Math.PI*2)
    ctx.fill()
  }
  function transform() {
    ctx.translate(p.x+contentX,-p.y+contentY)
    ctx.rotate(-p.angle*Math.PI/180)
  }
  function drawFront(factor){
    if (only) return
    ctx.save()
    transform()
    const x=-rowWidth/2+(!textOutline&&art&&!vertical?(p.placement==='left'?1:-1)*(artW+gap)/2:0)
    const y=-rowHeight/2+(!textOutline&&art&&vertical?(artH+gap)/2:0)
    ctx.translate(x+rowWidth/2,y+rowHeight/2)
    ctx.scale(factor,factor)
    ctx.translate(-x-rowWidth/2,-y-rowHeight/2)
    if(p.text) drawLine(p,main,x,y+p.size*0.86,rowWidth)
    if(p.sub) drawLine(p,sub,x,y+(p.text?p.size+p.leading:0)+p.subsize*0.86,rowWidth)
    ctx.restore()
  }
  const glyphMask=textOutline?getMask(()=>drawFront(1)):null
  let textDistance=null
  if(textOutline){
    if(!glyphMask.some(Boolean))throw new Error('Wybrany napis nie tworzy widocznych liter.')
    const letters=signedDistance(glyphMask,px,py)
    const expanded=Uint8Array.from(letters,d=>Number(d*step<=margin))
    const continuous=joinTextOutline(expanded,px,py,Math.ceil((1.2+p.bevel)/step))
    if(eye){
      const [x,y]=outlineAnchor(continuous,px,py,p.eye)
      eyeX=(x+.5-px/2)*step-side*eyeInset+p.eyeX
      eyeY=(y+.5-py/2)*step+(top?eyeInset:0)-p.eyeY
    }
    textDistance=signedDistance(continuous,px,py)
  }
  const contourDistance=p.shape==='contour'?signedDistance(getMask(()=>{
    const scale=Math.min((w-2*p.contourMargin)/contour.width,(h-2*p.contourMargin)/contour.height)
    const dw=contour.width*scale,dh=contour.height*scale
    ctx.drawImage(contour,-dw/2,-dh/2,dw,dh)
  }),px,py):null
  const mount=eye&&external?getMask(drawMount):null
  function baseMask(inset=0,withMount=false) {
    const mask=textDistance
      ? Uint8Array.from(textDistance,d=>Number(d*step<=-inset))
      : contourDistance
      ? Uint8Array.from(contourDistance,d=>Number(d*step<=p.contourMargin-inset))
      : getMask(()=>bodyPath(p,w,h,inset))
    if(withMount&&mount) for(let i=0;i<mask.length;i++) mask[i]|=mount[i]
    return mask
  }
  const body=baseMask(0,true)
  const hole=getMask(()=>{if(eye) circle(eyeX,eyeY,p.hole/2)})
  const collar=getMask(()=>{if(eye&&p.collar) circle(eyeX,eyeY,p.hole/2+collarWidth)})
  const keepEye=getMask(()=>{if(eye) drawMount()})
  const outline=baseMask(p.bevel)
  const inner=baseMask(p.bevel+p.border)
  const bevels=Array.from({length:Math.ceil(p.bevel/0.2)},(_,i)=>
    baseMask(p.bevel*(i+1)/Math.ceil(p.bevel/0.2),true))
  const safe=baseMask(Math.max(.65,p.bevel+.35,p.frame?p.bevel+p.border+.35:0))
  const rearSafe=baseMask(.65)
  function fitted(draw,area,enabled,present) {
    let factor=1
    let mask=getMask(()=>draw(1))
    const fits=mask=>mask.some(Boolean)&&!mask.some((bit,i)=>bit&&(!area[i]||keepEye[i]))
    if(enabled&&present&&!fits(mask)) {
      let low=.12,high=1
      const tiny=getMask(()=>draw(low))
      if(!fits(tiny)) return {mask,factor,unplaced:true}
      mask=tiny
      for(let n=0;n<7;n++) {
        const mid=(low+high)/2
        const candidate=getMask(()=>draw(mid))
        if(fits(candidate)){low=mid;mask=candidate}
        else high=mid
      }
      factor=low
    }
    return {mask,factor}
  }
  const front=textOutline?{mask:glyphMask,factor:1}:fitted(drawFront,safe,p.fitText,Boolean(!only&&(p.text.trim()||p.sub.trim())))
  const graphic=getMask(()=>{
    if(!art) return
    ctx.save()
    ctx.translate(p.artX+contentX,-p.artY+contentY)
    ctx.rotate(-p.angle*Math.PI/180)
    const x=only||vertical ? 0 : (p.placement==='left'?-1:1)*(rowWidth+gap)/2
    const y=!only&&vertical ? -(rowHeight+gap)/2 : 0
    if(image) {
      ctx.drawImage(image,x-artW/2,y-artH/2,artW,artH)
      const id=ctx.getImageData(0,0,px,py)
      for(let i=0;i<id.data.length;i+=4){
        const light=0.2126*id.data[i]+0.7152*id.data[i+1]+0.0722*id.data[i+2]
        if((light<p.threshold)===p.invert) id.data[i+3]=0
      }
      ctx.putImageData(id,0,0)
    } else {
      ctx.translate(x-artW/2,y-artH/2)
      ctx.scale(artW/24,artH/24)
      ctx.fill(new Path2D(icons[p.icon][1]),'evenodd')
    }
    ctx.restore()
  })
  const underside=fitted(factor=>{
    if(!p.reverse || !p.back) return
    ctx.save()
    ctx.translate(contentX,contentY)
    ctx.scale(-1,1)
    ctx.translate(p.backX,-p.backY)
    ctx.rotate(-p.backAngle*Math.PI/180)
    ctx.scale(factor,factor)
    drawLine(backStyle,back,-back.width/2,p.backSize*0.33,back.width)
    ctx.restore()
  },rearSafe,p.fitText,Boolean(p.reverse&&p.back.trim()))
  const details=(p.details??[]).flatMap((item,index)=>{
    const image=item.kind==='image'?images.get(item.image):null
    if(item.kind==='text'?!item.text.trim():!image)return []
    const back=item.side==='back'
    const mask=getMask(()=>{
      ctx.save()
      if(back)ctx.scale(-1,1)
      ctx.translate(item.x,-item.y)
      ctx.rotate(-item.angle*Math.PI/180)
      if(image){
        const h=item.size*image.height/image.width
        ctx.drawImage(image,-item.size/2,-h/2,item.size,h)
      }else{
        const style={...p,tracking:0,align:'center'}
        const line=textLine(style,item.text,item.size)
        drawLine(style,line,-line.width/2,item.size*.33,line.width)
      }
      ctx.restore()
    })
    return [{mask,back,material:5+index}]
  })
  return {p,px,py,step,body,hole,collar,keepEye,outline,inner,bevels,safe,rearSafe,details,text:front.mask,graphic,rear:underside.mask,w,h,fit:[front.factor,underside.factor],unplaced:front.unplaced||underside.unplaced||false}
}

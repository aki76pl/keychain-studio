import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

const stageThemes = {
  dark:{grid:[0x64776e,0x46564f,0x3f6755],capture:['#26352f','#101613']},
  light:{grid:[0x8299ca,0xa9badd,0x6f81bd],capture:['#f1f5ff','#d7e2f9']},
  navy:{grid:[0x6d91d8,0x394e83,0x6274c1],capture:['#20376c','#080d1e']},
}

export class StudioScene {
  constructor(host,onError) {
    this.host=host
    this.renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,2))
    this.renderer.shadowMap.enabled=true
    this.renderer.shadowMap.type=T.PCFSoftShadowMap
    this.renderer.localClippingEnabled=true
    this.renderer.toneMapping=T.ACESFilmicToneMapping
    this.renderer.toneMappingExposure=1.16
    this.renderer.domElement.setAttribute('aria-label','Interaktywny podgląd 3D breloka')
    host.append(this.renderer.domElement)
    this.renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();onError('Utracono kontekst WebGL.')})
    this.scene=new T.Scene()
    this.camera=new T.PerspectiveCamera(37,1,0.1,1500)
    this.camera.up.set(0,0,1)
    this.controls=new OrbitControls(this.camera,this.renderer.domElement)
    this.controls.enableDamping=true
    this.controls.minDistance=10
    this.controls.maxDistance=610
    this.controls.maxPolarAngle=Math.PI
    this.scene.add(new T.HemisphereLight(0xf2f5ff,0x566179,2.05))
    const key=new T.DirectionalLight(0xfffaf5,3.15)
    key.position.set(-48,38,75)
    key.castShadow=true
    Object.assign(key.shadow.camera,{left:-120,right:120,top:120,bottom:-120,near:1,far:245})
    key.shadow.mapSize.set(2048,2048)
    key.shadow.normalBias=.22
    key.shadow.bias=-.00015
    this.scene.add(key)
    const fill=new T.DirectionalLight(0xd6e9ff,1.15)
    fill.position.set(70,-24,40)
    const rim=new T.DirectionalLight(0xe8e2ff,1.45)
    rim.position.set(0,-40,70)
    this.scene.add(fill,rim)
    this.bed=new T.Mesh(new T.PlaneGeometry(1500,1500),new T.ShadowMaterial({opacity:0.34}))
    this.bed.position.z=-0.21
    this.bed.receiveShadow=true
    this.scene.add(this.bed)
    this.plane=new T.Plane(new T.Vector3(0,0,-1),1e4)
    this.group=new T.Group()
    this.scene.add(this.group)
    this.gridArea=0
    this.showGrid=true
    this.fit('iso')
    new ResizeObserver(()=>{
      const {clientWidth:w,clientHeight:h}=host
      if(!w||!h) return
      this.renderer.setSize(w,h)
      this.camera.aspect=w/h
      this.camera.updateProjectionMatrix()
      this.draw()
    }).observe(host)
    let dirty=true
    this.controls.addEventListener('change',()=>{dirty=true})
    this.renderer.setAnimationLoop(()=>{
      this.controls.update()
      if(dirty){dirty=false;this.draw()}
    })
  }
  draw(){
    const above=this.camera.position.z>=0
    this.bed.visible=above
    if(this.gridObject) this.gridObject.visible=this.showGrid&&above
    this.renderer.render(this.scene,this.camera)
  }
  grid(size,visible,theme) {
    if(this.gridArea!==size||this.theme!==theme) {
      if(this.gridObject) {
        this.scene.remove(this.gridObject)
        this.gridObject.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
      }
      this.gridArea=size
      this.theme=theme
      const [axisColor,lineColor,outlineColor]=stageThemes[theme].grid
      const grid=new T.GridHelper(size,Math.round(size/10),axisColor,lineColor)
      grid.material.transparent=true
      grid.material.opacity=0.36
      grid.rotation.x=Math.PI/2
      grid.position.z=-0.16
      const box=new T.LineLoop(new T.BufferGeometry().setFromPoints([
        [-1,-1],[1,-1],[1,1],[-1,1],
      ].map(([x,y])=>new T.Vector3(x*size/2,y*size/2,-0.14))),new T.LineBasicMaterial({color:outlineColor,transparent:true,opacity:0.7}))
      this.gridObject=new T.Group()
      this.gridObject.add(grid,box)
      this.scene.add(this.gridObject)
    }
    this.showGrid=visible
    this.draw()
  }
  style(colors,limit) {
    this.plane.constant=limit===null?1e4:limit
    for(const [i,mesh] of this.group.children.entries()) mesh.material.color.set(colors[i])
    this.draw()
  }
  setModel(model,colors,limit) {
    this.dims=model.dims
    for(const mesh of [...this.group.children]){
      mesh.geometry.dispose()
      mesh.material.dispose()
      this.group.remove(mesh)
    }
    const lists=Array.from({length:colors.length},()=>[])
    for(let i=0;i<model.materials.length;i++){
      lists[model.materials[i]-1].push(model.indices[i*3],model.indices[i*3+1],model.indices[i*3+2])
    }
    const positions=new T.BufferAttribute(model.positions,3)
    lists.forEach((index,i)=>{
      const geometry=new T.BufferGeometry()
      geometry.setAttribute('position',positions)
      geometry.setIndex(new T.Uint32BufferAttribute(index,1))
      geometry.computeBoundingSphere()
      const mat=new T.MeshStandardMaterial({color:colors[i],roughness:.4,metalness:.035,flatShading:true,clippingPlanes:[this.plane],clipShadows:true})
      const object=new T.Mesh(geometry,mat)
      object.castShadow=true
      object.receiveShadow=true
      this.group.add(object)
    })
    this.style(colors,limit)
  }
  fit(view) {
    const d=this.dims||[-36,-15,0,35,15,4]
    const center=new T.Vector3((d[0]+d[3])/2,(d[1]+d[4])/2,Math.min(d[5]/2,3))
    const extent=Math.max(d[3]-d[0],(d[4]-d[1])*1.25)
    const aspect=Math.min(1,this.camera.aspect)
    const distance=extent*(view==='detail'?1.08:1.72)/Math.max(.44,aspect)
    const direction={iso:[.34,-.65,1],top:[0,-.001,1],side:[0,-1,.09],detail:[-.46,-.65,.72],back:[0,.001,-1]}[view]||[.34,-.65,1]
    this.controls.target.copy(center)
    this.camera.position.copy(center).add(new T.Vector3(...direction).normalize().multiplyScalar(distance))
    this.controls.update()
    this.draw()
  }
  pointOnFace(event,z){
    const rect=this.renderer.domElement.getBoundingClientRect()
    const cursor=new T.Vector2((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2)
    this.camera.updateMatrixWorld()
    const ray=new T.Raycaster()
    ray.setFromCamera(cursor,this.camera)
    return ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,0,1),-z),new T.Vector3())
  }
  capture(format,transparent=false) {
    this.draw()
    const source=this.renderer.domElement
    const target=document.createElement('canvas')
    target.width=source.width
    target.height=source.height
    const ctx=target.getContext('2d')
    if(!transparent) {
      const g=ctx.createRadialGradient(target.width*.48,target.height*.38,0,target.width*.5,target.height*.5,target.width*.7)
      g.addColorStop(0,stageThemes[this.theme??'light'].capture[0])
      g.addColorStop(1,stageThemes[this.theme??'light'].capture[1])
      ctx.fillStyle=g
      ctx.fillRect(0,0,target.width,target.height)
    }
    ctx.drawImage(source,0,0)
    return target.toDataURL(format==='png'?'image/png':'image/jpeg',.95)
  }
}

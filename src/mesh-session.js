import { makeMesh, slabs } from './mesh.js'

function materialMeshes(input,stack){
  return Array.from({length:4+(input.p.details?.length??0)},(_,i)=>makeMesh(input,stack,i+1))
}

export function createMeshSession(post) {
  let input, stack
  return data=>{
    const {id,kind,input:next}=data
    try {
      if(kind==='series') {
        const layers=slabs(next)
        const whole=makeMesh(next,layers)
        if(!whole.indices.length||whole.issue) throw new Error(whole.issue||'Brak geometrii.')
        const meshes=materialMeshes(next,layers)
        const invalid=meshes.find(mesh=>mesh.issue)
        if(invalid)throw new Error(invalid.issue)
        post({id,kind,meshes,dims:whole.dims,diagnostics:layers.diagnostics,clipped:layers.clipped},meshes.flatMap(m=>[m.positions.buffer,m.indices.buffer,m.materials.buffer]))
      } else if(kind==='build') {
        input=next
        stack=slabs(input)
        const mesh=makeMesh(input,stack)
        if(!mesh.indices.length) throw new Error('Projekt nie zawiera bryły.')
        post({id,kind,mesh,clipped:stack.clipped,diagnostics:stack.diagnostics,fit:input.fit,unplaced:input.unplaced,bodySize:[input.w,input.h]},[mesh.positions.buffer,mesh.indices.buffer,mesh.materials.buffer])
      } else {
        const meshes=materialMeshes(input,stack)
        const invalid=meshes.find(mesh=>mesh.issue)
        if(invalid) throw new Error('Nie można rozdzielić części 3MF. Zmień obrys lub położenie detalu. '+invalid.issue)
        post({id,kind,meshes},meshes.flatMap(m=>[m.positions.buffer,m.indices.buffer,m.materials.buffer]))
      }
    } catch(error) {
      post({id,kind,error:error.message})
    }
  }
}

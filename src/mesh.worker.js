import { createMeshSession } from './mesh-session.js'

const handle = createMeshSession((data, transfer)=>self.postMessage(data, transfer))
self.onmessage = ({data})=>handle(data)

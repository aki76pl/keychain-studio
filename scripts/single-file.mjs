import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
const read = path => readFile(join('dist',path),'utf8')
let page = await read('index.html')
const script = page.match(/<script[^>]+src="([^"]+)"[^>]*><\/script>/)
const style = page.match(/<link[^>]+href="([^"]+)"[^>]*>/)
if(!script||!style) throw new Error('Brakuje skryptu lub stylów w kompilacji Vite.')
const js=(await read(script[1])).replace(/<\/script/gi,'<\\/script')
const css=await read(style[1])
const notices=await Promise.all(['three','fflate'].map(name=>readFile(join('node_modules',name,'LICENSE'),'utf8')))
page=page.replace('</html>',()=>`<!-- Licencje bibliotek\n${notices.join('\n\n').replace(/-->/g,'-- >')}\n--></html>`)
page=page.replace(script[0],'').replace(style[0],()=>`<style>${css}</style>`)
  .replace('</body>',()=>`<script>${js}</script></body>`)
await writeFile(process.argv[2]||'release/Keychain_Studio_Offline.html',page)

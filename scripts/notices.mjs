import { readFile, writeFile, readdir } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root=dirname(dirname(fileURLToPath(import.meta.url)))
const lock=JSON.parse(await readFile(join(root,'package-lock.json'),'utf8'))
const groups=new Map()
for (const [dir,pkg] of Object.entries(lock.packages)) {
  if (!dir || pkg.dev)continue
  const files=(await readdir(join(root,dir))).filter(s=>/^(licen[cs]e|notice)([.-].+)?$/i.test(s))
  const name=dir.split('node_modules/').pop()
  if (!files.length)throw Error('Missing license text for '+name)
  for(const file of files) {
    const license=(await readFile(join(root,dir,file),'utf8')).replaceAll('\r\n','\n').trim()
    groups.set(license,[...groups.get(license)??[],name+' '+pkg.version])
  }
}
const lines=['FlowLedger '+lock.version+' | Component notices','Includes direct and transitive runtime dependencies.']
for (const [body,libs] of groups)lines.push('\n'+'='.repeat(70),libs.join(', '),'',body)
await writeFile(join(root,'public','NOTICE.txt'),lines.join('\n')+'\n','utf8')
console.log('Third-party notice groups:',groups.size)


import { Capacitor, registerPlugin } from '@capacitor/core'
import { UserError, requireValid } from '../domain/model'
import { maxFile, checkSize } from './backup'

interface DocumentBridge {
  save(request:{name:string; text:string}):Promise<{cancelled?:boolean}>
  open():Promise<{text?:string;cancelled?:boolean}>
}
const bridge = registerPlugin<DocumentBridge>('LedgerDocuments')

export async function saveDocument(name:string,text:string) {
  checkSize(text)
  if (Capacitor.isNativePlatform()) {
    try {
      const result = await bridge.save({name,text})
      return !result.cancelled
    } catch (e) {
      throw new UserError(e instanceof Error ? e.message : '保存失败，请换一个目录')
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text],{type:name.endsWith('.csv')?'text/csv;charset=utf-8':'application/json'}))
  a.download = name
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  return true
}

export async function openDocument():Promise<string|null> {
  if (Capacitor.isNativePlatform()) {
    try {
      const result = await bridge.open()
      return result.cancelled ? null : result.text ?? ''
    } catch (e) {
      throw new UserError(e instanceof Error ? e.message : '文件读取失败')
    }
  }
  const file = await new Promise<File|null>(resolve=>{
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json,application/json'
    input.oncancel = () => resolve(null)
    input.onchange = () => resolve(input.files?.[0] ?? null)
    input.click()
  })
  if (!file) return null
  requireValid(file.size<=maxFile,'仅支持 24 MB 以内的备份')
  return file.text()
}


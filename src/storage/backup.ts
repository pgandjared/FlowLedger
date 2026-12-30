import { z } from 'zod'
import { dataSchema, settingsSchema, type Snapshot, type Data, UserError, requireValid } from '../domain/model'
import { normalized } from '../domain/integrity'
import { decimal } from '../domain/money'
import { newest } from '../domain/math'

const marker = 'FlowLedger'
const rounds = 600_000
export const maxFile = 24 * 1024 * 1024
const encoder = new TextEncoder()
const context = encoder.encode('FlowLedger:v1:PBKDF2-SHA256:600000:AES-256-GCM')
const header = {app:z.literal(marker), version:z.literal(1)}
const plain = z.strictObject({
  ...header, exportedAt:z.iso.datetime(), settings:settingsSchema, data:dataSchema,
})
const envelope = z.strictObject({
  ...header, encrypted:z.literal(true), kdf:z.literal('PBKDF2-SHA256'),
  rounds:z.literal(rounds), cipher:z.literal('AES-256-GCM'),
  salt:z.string().length(24), iv:z.string().length(16), payload:z.string().min(24).max(maxFile),
})

function asBase64(buf:ArrayBuffer) {
  const arr = new Uint8Array(buf)
  let text = ''
  for (let i=0; i<arr.length; i+=0x6000) text += String.fromCharCode(...arr.subarray(i,i+0x6000))
  return btoa(text)
}
const unbase64 = (text:string) => Uint8Array.from(atob(text), ch=>ch.charCodeAt(0))
async function derive(password:string, salt:Uint8Array<ArrayBuffer>) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password),'PBKDF2',false,['deriveKey'])
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:rounds,hash:'SHA-256'},key,
    {name:'AES-GCM',length:256}, false, ['encrypt','decrypt'])
}
export function checkSize(text:string) {
  requireValid(encoder.encode(text).length <= maxFile,'仅支持 24 MB 以内的文件')
  return text
}
export async function createBackup(snap: Snapshot, password?: string) {
  const body = {app:marker, version:1, exportedAt:new Date().toISOString(), data:snap.data, settings:snap.settings}
  // Validate the same format that recovery consumes before handing it to a file provider.
  normalized(plain.parse(body).data)
  const json = checkSize(JSON.stringify(body))
  if (password === undefined) return json
  requireValid(password.trim().length >= 8 && password.length<=128, '请设置 8 到 128 位备份密码')
  requireValid(globalThis.crypto?.subtle,'当前系统不支持加密，请更新 Android WebView')
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await derive(password,salt)
  const ciphertext = await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:context}, key, encoder.encode(json))
  return checkSize(JSON.stringify({app:marker,version:1,encrypted:true,kdf:'PBKDF2-SHA256',rounds,
    cipher:'AES-256-GCM',salt:asBase64(salt.buffer),iv:asBase64(iv.buffer),payload:asBase64(ciphertext)}))
}

export function parseFile(text:string):unknown {
  checkSize(text)
  let obj
  try { obj=JSON.parse(text.replace(/^\uFEFF/,'')) }
  catch { throw new UserError('请选择流光账本导出的 JSON 备份') }
  requireValid(obj && obj.app === marker, '无法识别此备份文件')
  requireValid(obj.version===1, '不支持此备份版本，请检查应用版本')
  return obj
}
export const isLocked = (obj:unknown) => !!obj && typeof obj==='object' && 'encrypted' in obj && obj.encrypted===true

export async function readBackup(obj:unknown, password?:string) {
  let value = obj
  if (isLocked(obj)) {
    const box = envelope.safeParse(obj)
    requireValid(box.success,'加密文件格式不完整')
    requireValid(password && password.length<=128, '请输入备份密码')
    requireValid(globalThis.crypto?.subtle,'当前系统不支持解密，请更新 Android WebView')
    try {
      const salt = unbase64(box.data.salt)
      const iv = unbase64(box.data.iv)
      if (salt.length!==16 || iv.length!==12) throw Error()
      const key = await derive(password,salt)
      const opened = await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:context},key,unbase64(box.data.payload))
      value=JSON.parse(new TextDecoder().decode(opened))
    } catch {
      throw new UserError('密码不正确或备份文件已损坏')
    }
  }
  const result = plain.safeParse(value)
  requireValid(result.success,'备份结构、金额或日期无效，未写入数据')
  const {data,duplicates} = normalized(result.data.data)
  return {snap:{data, settings:result.data.settings}, duplicates, exportedAt:result.data.exportedAt}
}

function csvCell(value:string) {
  const text = /^[\s\u0000-\u001f]*[=+@\-＝＋－＠]/u.test(value) || /^[\t\r\n]/.test(value) ? "'" + value : value
  return '"' + text.replaceAll('"','""') + '"'
}

export function csv(data: Data) {
  const accounts = new Map(data.accounts.map(a=>[a.id,a.name]))
  const categories = new Map(data.categories.map(a=>[a.id,a.name]))
  const lines = ['日期,类型,分类,金额（元）,账户,转入账户,备注,流水ID']
  const types = {expense:'支出',income:'收入',transfer:'转账'}
  for (const t of [...data.transactions].sort(newest)) {
    const move = t.type==='transfer'
    lines.push([t.date, types[t.type], move ? '' : categories.get(t.categoryId)!,
      decimal(t.amount).replaceAll(',',''), accounts.get(t.accountId)!, move ? accounts.get(t.toId)! : '', t.note, t.id]
      .map(csvCell).join(','))
  }
  return checkSize('\uFEFF'+lines.join('\r\n')+'\r\n')
}


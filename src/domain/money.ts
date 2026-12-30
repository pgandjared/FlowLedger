import { MAX_CENTS, requireValid } from './model'

/** Parse decimal text directly in cents. Never multiply a floating-point yuan value. */
export function cents(text: string, allowSigned = false, allowZero = false) {
  const clean = text.trim()
  requireValid(/^-?\d{1,9}(?:\.\d{0,2})?$/.test(clean), '金额最多 9 位整数、2 位小数')
  const [whole, decimals = ''] = clean.replace('-', '').split('.')
  const value = Number(whole) * 100 + Number(decimals.padEnd(2, '0'))
  requireValid(value <= MAX_CENTS && (allowSigned || !clean.startsWith('-')), '请输入有效金额')
  requireValid(allowZero || value > 0, '金额需要大于 0')
  return clean.startsWith('-') && value ? -value : value
}

export function editValue(value: number) {
  const a = Math.abs(value)
  const remainder = a % 100
  return (value < 0 ? '-' : '') + Math.floor(a / 100) + (remainder ? '.' + String(remainder).padStart(2, '0') : '')
}

const formatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 })
export function decimal(value: number) {
  const a = Math.abs(value)
  return (value < 0 ? '-' : '') + formatter.format(Math.floor(a/100)) + '.' + String(a % 100).padStart(2,'0')
}

export function keypad(text: string, digit: string) {
  if (digit === 'back') return text.slice(0,-1)
  if (digit === 'clear') return ''
  if (digit === '.') return text.includes('.') ? text : (text || '0') + '.'
  if (!/^\d+$/.test(digit)) return text
  const next = (text + digit).replace(/^0+(?=\d)/, '')
  return /^\d{1,9}(\.\d{0,2})?$/.test(next) ? next : text
}


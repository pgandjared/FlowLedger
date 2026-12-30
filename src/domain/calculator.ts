import { MAX_CENTS, requireValid } from './model'
import { editValue } from './money'

const MAX_LENGTH = 120
const op = /[+\-×÷]/
const lastOp = /[+\-×÷]$/
const literal = /^\d{1,9}(?:\.\d{0,6})?$/
export const hasOperation = (text:string) => op.test(text.slice(1))

/** Operands use fixed decimal text. An optional leading sign belongs to a settled negative result. */
export function calculationKey(text:string, key:string) {
  if (key==='clear') return ''
  if (key==='back') return text.length===2 && text[0]==='-' ? '' : text.slice(0,-1)
  const input=key==='*'?'×':key==='/'?'÷':key==='−'?'-':key
  if (/^[+\-×÷]$/.test(input)) {
    if (!text) return input==='-'?'0-':''
    if (lastOp.test(text)) return text.slice(0,-1)+input
    requireValid(text.length<MAX_LENGTH,'算式太长，请先结算')
    return text+input
  }
  if(!/^(?:[0-9]|00|\.)$/.test(input)) return text
  const current=text.split(op).at(-1)!
  const before=text.slice(0,text.length-current.length)
  if (input==='.' && current.includes('.')) return text
  const next=(current || (input==='.'?'0':''))+input
  const value=next.replace(/^0+(?=\d)/,'')
  requireValid(literal.test(value),'每个数最多 9 位整数、6 位小数')
  requireValid(before.length+value.length<=MAX_LENGTH,'算式太长，请先结算')
  return before+value
}

type Fraction = { n:bigint; d:bigint }
function operand(value:string):Fraction {
  requireValid(literal.test(value),'请检查算式')
  const [whole,fraction='']=value.split('.')
  return {n:BigInt(whole+fraction),d:10n**BigInt(fraction.length)}
}
function add(a:Fraction,b:Fraction):Fraction {
  return {n:a.n*b.d+b.n*a.d,d:a.d*b.d}
}

/**
 * A signed sum of products. Resolve × and ÷ left to right inside a term.
 * Bound input before parsing and only round the final rational value to cents.
 */
export function calculateCents(text:string):number {
  requireValid(text.length>0 && text.length<=MAX_LENGTH,'请输入有效算式')
  const clean=text.replaceAll('*','×').replaceAll('/','÷').replaceAll('−','-').replace(lastOp,'')
  const negative=clean.startsWith('-')
  const parts=(negative?clean.slice(1):clean).split(/([+\-×÷])/)
  let total:Fraction={n:0n,d:1n}
  let term=operand(parts[0])
  if(negative) term.n=-term.n
  for (let i=1;i<parts.length;i+=2) {
    const symbol=parts[i]
    const value=operand(parts[i+1])
    if(symbol==='×') {
      term={n:term.n*value.n,d:term.d*value.d}
    } else if(symbol==='÷') {
      requireValid(value.n!==0n,'除数不能为 0')
      term={n:term.n*value.d,d:term.d*value.n}
    } else {
      total=add(total,term)
      term={n:symbol==='-'?-value.n:value.n,d:value.d}
    }
  }
  const {n,d}=add(total,term)
  const magnitude=((n<0n?-n:n)*200n+d)/(2n*d)
  requireValid(magnitude<=BigInt(MAX_CENTS),'结果超出金额上限')
  return Number(n<0n?-magnitude:magnitude)
}

export type Calculation = {text:string; settled:boolean}
export function enterKey(state:Calculation,key:string):Calculation {
  if (key==='=') {
    if (!hasOperation(state.text)) return state
    return {text:editValue(calculateCents(state.text)),settled:true}
  }
  const replace=state.settled && /^(?:[0-9]|00|\.)$/.test(key)
  return {text:calculationKey(replace?'':state.text,key),settled:false}
}


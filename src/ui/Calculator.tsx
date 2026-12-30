import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Check, Delete } from 'lucide-react'
import { calculateCents, enterKey, hasOperation } from '../domain/calculator'
import { decimal, editValue } from '../domain/money'
import { humanError } from '../domain/model'
import { report, toast, useNav } from './state'

export function useCalculator(initial?:number) {
  const [state,update]=useState(()=>({text:initial===undefined?'':editValue(initial),settled:false}))
  const preview=useMemo(()=>{
    const pending=hasOperation(state.text)
    try {
      const amount=state.text ? calculateCents(state.text) : 0
      return {pending,amount,error:''}
    } catch(error) {
      return {pending,amount:0,error:humanError(error)}
    }
  },[state.text])
  const press=(key:string)=>{
    try {update(enterKey(state,key))}
    catch(error){report(error)}
  }
  return {...state,...preview,press}
}
type Calculator=ReturnType<typeof useCalculator>

export function CalculationDisplay({calc,label}:{calc:Calculator;label:string}) {
  const {text,settled,pending,amount,error}=calc
  const expression=useRef<HTMLSpanElement>(null)
  const showFormula=pending || /\.\d{3,}$/.test(text)
  useLayoutEffect(()=>{
    const el=expression.current
    if (el) el.scrollLeft=el.scrollWidth
  },[text])
  const display=showFormula||settled ? decimal(amount).replaceAll(',','') : text||'0.00'
  return <div className="amount-input calculator-display">
    <small>{label}</small>
    <div className="calc-values">
      {showFormula&&<span className="formula" aria-label="当前算式" ref={expression}>{text}</span>}
      <output className={error?'calc-error':display.length>=10?'long':''} aria-label="输入金额" aria-live="polite">
        {error||<><i>¥</i>{display}</>}
      </output>
    </div>
  </div>
}

const keys=['clear','÷','×','back','1','2','3','-','4','5','6','+','7','8','9','0','00','.']
function keyLabel(key:string) {
  return key==='clear'?'清零':key==='back'?'退格':key
}
export function CalculatorPad({calc,busy,save,label}:{
  calc:Calculator; busy:boolean;save:(amount:number)=>void;label:string
}) {
  const [layer]=useState(()=>useNav.getState().layers.at(-1)?.key)
  const active=useNav(s=>s.layers.at(-1)?.key===layer)
  const press=(key:string)=>{
    if(!active || busy) return
    if(key==='confirm') {
      if (calc.pending) calc.press('=')
      else if (calc.error) toast(calc.error,false)
      else if (calc.amount<=0) toast('金额需要大于 0',false)
      else save(calc.amount)
    } else calc.press(key)
  }
  useEffect(()=>{
    if(!active || busy) return
    const keyboard=(e:KeyboardEvent)=>{
      if(e.isComposing || e.ctrlKey || e.altKey || e.metaKey ||
        e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement) return
      let key=e.key
      if(key==='Enter') {
        if(e.target instanceof HTMLButtonElement && !e.target.closest('.calculator-pad'))return
        key='confirm'
      } else if(key==='Backspace')key='back'
      else if(key==='Delete'||key==='c'||key==='C')key='clear'
      else if(!/^[0-9.+\-*×/÷=]$/.test(key))return
      e.preventDefault()
      if(!e.repeat || key==='back')press(key)
    }
    window.addEventListener('keydown',keyboard)
    return ()=>window.removeEventListener('keydown',keyboard)
  })
  return <div className="keypad calculator-pad" role="group" aria-label="计算器">
    {keys.map(key=><button key={key} type="button" aria-label={keyLabel(key)} disabled={busy}
      className={key==='clear'||key==='back'?'calc-tool':/^[+\-×÷]$/.test(key)?'calc-op':''}
      onClick={()=>press(key)}>
      {key==='clear'?'C':key==='back'?<Delete size={21}/>:key==='-'?'−':key}
    </button>)}
    <button className="pad-submit" type="button" onClick={()=>press('confirm')} disabled={busy}>
      {calc.pending ? <span className="calc-equals">=</span>
        : <span className="calc-save"><Check size={23}/>{label}</span>}
    </button>
  </div>
}


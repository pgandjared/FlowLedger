import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeftRight, ChevronDown, Delete, Plus, PencilLine, Check } from 'lucide-react'
import { identity, requireValid, type Payment, type Entry } from '../domain/model'
import { cents, editValue, keypad } from '../domain/money'
import { db } from '../storage/db'
import {
  close, confirmDelete, useAction, open, useLedger, useNav, toast, setMonth, celebrate,
} from '../ui/state'
import { PanelTitle, Segments, DeleteButton, DateField, Amount, IconButton } from '../ui/common'
import { Badge } from '../ui/icons'
import { CalculationDisplay, CalculatorPad, useCalculator } from '../ui/Calculator'
import { DayButton } from '../ui/DayPicker'

interface PadProps {
  text:string
  onText:(next:string)=>void
  busy:boolean
  save:()=>void
  label:string
}
function Keypad({text,onText,busy,save,label}:PadProps) {
  const [key,setKey]=useState<number>()
  const top=useNav(s=>s.layers.at(-1)?.key)
  useEffect(()=>{setKey(useNav.getState().layers.at(-1)?.key)},[])
  useEffect(()=>{
    if (top!==key) return
    const press = (ev:KeyboardEvent)=>{
      if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLSelectElement || ev.ctrlKey || ev.metaKey || ev.altKey) return
      if (/^[0-9.]$/.test(ev.key)||ev.key==='Backspace') {
        ev.preventDefault()
        onText(keypad(text,ev.key==='Backspace'?'back':ev.key))
      }
    }
    window.addEventListener('keydown',press)
    return ()=>window.removeEventListener('keydown',press)
  },[onText,key,top,text])
  const digits=['1','2','3','back','4','5','6','clear','7','8','9','0','00','.']
  return <div className="keypad">
    {digits.map(x=><button key={x} type="button" aria-label={x==='back'?'退格':x==='clear'?'清零':x} className={x==='clear'?'key-alt':''}
      onClick={()=>onText(keypad(text,x))}>{x==='back'?<Delete size={21}/>:x==='clear'?'清零':x}</button>)}
    <button className="pad-submit" type="button" disabled={busy} onClick={save}><Check size={23}/>{label}</button>
  </div>
}

function AmountInput({text,label}:{text:string;label:string}) {
  const shown=text || '0.00'
  return <div className="amount-input">
    <small>{label}</small>
    <output className={shown.length>=10?'long':''} aria-label="输入金额"><i>¥</i>{shown}</output>
  </div>
}

function NoteAndDate({date,setDate,note,setNote,forBill=false}:{
  date:string;setDate:(value:string)=>void;note:string;setNote:(value:string)=>void;forBill?:boolean
}) {
  const {today}=useLedger()
  return <div className="quick-note">
    <PencilLine size={15}/>
    <input value={note} type="text" aria-label="备注" maxLength={250} placeholder="添加备注" onChange={e=>setNote(e.target.value)}/>
    {forBill?<DayButton forBill day={date} onSelect={setDate}/>:<DateField date={date} max={today} onDate={setDate}/>}
  </div>
}

function AccountChoice({value,label,onChange}:{value:string;label:string;onChange:(value:string)=>void}) {
  const {view}=useLedger()
  const selected=view.accounts.get(value)
  return <button type="button" aria-label={label} aria-haspopup="dialog" className="account-choice" onClick={()=>open({kind:"chooseAccount",label,selected:value,choose:onChange})}>
    {selected&&<Badge {...selected} size={17}/>}
    <span className="truncate">{selected?.name??"选择账户"}</span><ChevronDown size={14}/>
  </button>
}

export function PaymentEditor({id,type:initialType,accountId,categoryId,date:initialDate}:{id?:string;type?:Payment['type'];accountId?:string;categoryId?:string;date?:string}) {
  const {data,view,today}=useLedger()
  const old=data.transactions.find(x=>x.id===id)
  const [type,setType]=useState<Payment['type']>(old?.type??initialType??'expense')
  const calc=useCalculator(old?.amount)
  const [from,setFrom]=useState(old?.accountId??accountId??data.accounts[0].id)
  const [preferredTo,setTo]=useState(old?.type==='transfer'?old.toId:data.accounts.find(a=>a.id!==from)?.id??'')
  const to=preferredTo && preferredTo!==from && view.accounts.has(preferredTo) ? preferredTo :
    data.accounts.find(a=>a.id!==from)?.id??''
  const [note,setNote]=useState(old?.note??'')
  // The global + button records today, even after browsing a historical budget or report.
  const [date,setDate]=useState(old?.date??initialDate??today)
  const [selected,pick]=useState(old && old.type!=='transfer'?old.categoryId:categoryId??'')
  const previousCount=useRef(data.categories.length)
  useEffect(()=>{
    if (data.categories.length>previousCount.current) {
      const added=data.categories.at(-1)
      if(added?.type===type)pick(added.id)
    }
    previousCount.current=data.categories.length
  },[data.categories,type])
  const cats=useMemo(()=>data.categories.filter(c=>c.type===type),[data.categories,type])
  const cat=cats.find(x=>x.id===selected)??cats[0]
  const {busy,perform}=useAction()
  // Amount and note edits don't need to rebuild each category's SVG tree.
  const categoryButtons=useMemo(()=>cats.map(c=>
    <button type="button" key={c.id} aria-pressed={c.id===cat?.id} className={'tint-'+c.color} onClick={()=>pick(c.id)}>
      <Badge {...c} size={20}/><span className="truncate">{c.name}</span>
    </button>
  ),[cats,cat])
  const swap=()=>{setFrom(to);setTo(from)}
  const save=(amount:number)=>perform(async()=>{
    requireValid(Number.isSafeInteger(amount)&&amount>0,'金额需要大于 0')
    requireValid(date<=today,'记账日期不能晚于今天')
    const row={...identity(old),amount,date,note:note.trim(),accountId:from}
    if (type==='transfer') {
      requireValid(to && from!==to,'请选择两个不同的账户')
      await db.savePayment({...row,type,toId:to})
    } else {
      requireValid(cat,'请先创建分类')
      await db.savePayment({...row,type,categoryId:cat.id})
    }
    setMonth(date.slice(0,7))
    close()
    toast(old?'账单已更新':type==='transfer'?'转账已记录':'已记一笔')
  })
  return <div className={'quick-sheet bill-sheet type-'+type}>
    <PanelTitle sheet title={old?'编辑账单':'记一笔'} right={old&&<DeleteButton label="删除账单" onClick={()=>confirmDelete('transactions',old.id,'删除这笔账单？','相关账户余额和统计会同步更新。')}/>}/>
    <div className="quick-body">
      <Segments label="账单类型" value={type} onChange={setType} options={[['expense','支出'],['income','收入'],['transfer','转账']]}/>
      <CalculationDisplay calc={calc} label={type==='transfer'?'转账金额':cat?.name??'金额'}/>
      {type==='transfer' ? <div className="transfer-box">
        {data.accounts.length<2 ? <button type="button" className="em-link" onClick={()=>open({kind:'accountEdit'})}>新增一个转入账户</button> : <>
          <div className="transfer-choices">
            <div><small>转出账户</small><AccountChoice value={from} label="转出账户" onChange={v=>{if(v===to)setTo(from);setFrom(v)}}/></div>
            <IconButton icon={ArrowLeftRight} label="交换账户" onClick={swap}/>
            <div><small>转入账户</small><AccountChoice value={to} label="转入账户" onChange={v=>{if(v===from)setFrom(to);setTo(v)}}/></div>
          </div>
          <p>转账不计入收支和预算</p>
        </>}
      </div> : <>
        <div className="category-grid" role="group" aria-label="分类" key={type}>
          {categoryButtons}
          <button type="button" className="add-cat" onClick={()=>open({kind:'categoryEdit',type})}><span className="badge"><Plus size={20}/></span><span>新分类</span></button>
        </div>
        <div className="quick-account">
          <AccountChoice value={from} label="记账账户" onChange={setFrom}/>
          <span>余额 <Amount value={view.balances.get(from)??0}/></span>
        </div>
      </>}
      <NoteAndDate forBill {...{date,setDate,note,setNote}}/>
      <CalculatorPad calc={calc} label={old?'保存':type==='transfer'?'转账':'记账'} busy={busy} save={save}/>
    </div>
  </div>
}

export function EntryEditor({id,goalId,type:initial}:{id?:string;goalId:string;type:Entry['type']}) {
  const {data,view,today}=useLedger()
  const goal=data.goals.find(g=>g.id===goalId)
  const old=data.entries.find(x=>x.id===id)
  const [type,setType]=useState(initial)
  const [text,setText]=useState(old?editValue(old.amount):'')
  const [date,setDate]=useState(old?.date??today)
  const [note,setNote]=useState(old?.note??'')
  const {busy,perform}=useAction()
  const saved=view.saved.get(goalId)??0
  const save=()=>perform(async()=>{
    requireValid(goal,'未找到目标')
    requireValid(date<=today,'存取日期不能晚于今天')
    const amount=cents(text)
    const adjusted=saved-(old?(old.type==='deposit'?old.amount:-old.amount):0)+(type==='deposit'?amount:-amount)
    await db.saveEntry({...identity(old),goalId,type,date,note:note.trim(),amount})
    close()
    if (adjusted>=goal.target && saved<goal.target) celebrate()
    else toast(old?'存取记录已更新':type==='deposit'?'已存入目标':'已从目标取出')
  })
  return <div className={'quick-sheet type-'+type}>
    <PanelTitle sheet title={old?'编辑存取记录':'存入或取出'} right={old&&<DeleteButton label="删除存取记录" onClick={()=>confirmDelete('entries',old.id,'删除这笔存取记录？','目标进度将重新计算。')}/>}/>
    <div className="quick-body">
      <Segments label="存取类型" value={type} onChange={setType} options={[['deposit','存入'],['withdraw','取出']]}/>
      <div className="goal-choice">{goal&&<Badge {...goal}/>}<span className="truncate">{goal?.name}</span><small>已存 <Amount value={saved}/></small></div>
      <AmountInput text={text} label={type==='deposit'?'存入金额':'取出金额'}/>
      <NoteAndDate {...{date,setDate,note,setNote}}/>
      <Keypad text={text} onText={setText} label={old?'保存':type==='deposit'?'存入':'取出'} busy={busy} save={save}/>
      <p className="help text-center">独立存钱本，不改变日常账户余额</p>
    </div>
  </div>
}

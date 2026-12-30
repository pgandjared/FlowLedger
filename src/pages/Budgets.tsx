import { useState } from 'react'
import { ChartPie, Plus, ArrowRight, PencilLine, Check, CircleGauge, AlertCircle } from 'lucide-react'
import { type Budget, identity, requireValid } from '../domain/model'
import { summarize, budgetState } from '../domain/math'
import { editValue, cents } from '../domain/money'
import { db } from '../storage/db'
import { useLedger, useNav, open, close, confirmDelete, useAction, toast } from '../ui/state'
import { ChoiceButton } from '../ui/Choice'
import { Badge } from '../ui/icons'
import { Amount, Button, DeleteButton, MoneyField, Progress, MonthButton, PanelTitle, SubTitle, Field, Empty } from '../ui/common'

const statuses={ok:'可用',near:'接近上限',full:'已用完',over:'已超支'}
function BudgetCard({budget,stats}:{budget:Budget;stats:ReturnType<typeof summarize>}) {
  const {settings,view}=useLedger()
  const info=budgetState(budget,stats)
  const category=budget.categoryId?view.categories.get(budget.categoryId):undefined
  const edit=()=>open({kind:'budgetEdit',id:budget.id,scope:category?'category':'all'})
  return <button type="button" className={'card budget-card tint-'+(category?.color??'iris')+' '+info.status} onClick={edit}>
    <span className="budget-top">
      {category?<Badge {...category}/>:<span className="badge"><ChartPie size={20}/></span>}
      <b className="truncate">{category?.name??'月度总预算'}</b>
      {info.status!=='ok'&&<span className="warning-tag">{statuses[info.status as keyof typeof statuses]}</span>}
      <PencilLine size={15}/>
    </span>
    <span className="budget-value"><strong><Amount value={Math.abs(info.left)} roll/></strong><span>{info.left<0?'超出':'剩余'}</span></span>
    <Progress ratio={info.ratio}/>
    <span className="row-between budget-bottom">
      <span>已用 <Amount value={info.used}/> / <Amount value={budget.amount}/></span>
      {!settings.hidden&&<span>{info.percent}%</span>}
    </span>
  </button>
}

export function BudgetNotice({monthly=false}:{monthly?:boolean}) {
  const month=useNav(s=>s.month)
  const {view,data,settings}=useLedger()
  const stats=summarize(view.months.get(month)??[])
  const list=data.budgets.filter(b=>b.month===month && (!monthly||!!b.categoryId))
    .map(b=>({b,...budgetState(b,stats)})).filter(x=>x.status!=='ok').sort((a,b)=>b.ratio-a.ratio)
  if (!list.length||settings.hidden) return null
  const first=list[0]
  const label=first.b.categoryId?view.categories.get(first.b.categoryId)?.name:'月度总'
  return <button type="button" className={'budget-notice '+first.status} onClick={()=>open({kind:'budgets'})}>
    <AlertCircle size={16}/><span className="truncate">{label}预算{statuses[first.status as keyof typeof statuses]}{list.length>1?'，共 '+list.length+' 项提醒':''}</span><ArrowRight size={15}/>
  </button>
}

export function Budgets() {
  const {data,view}=useLedger()
  const month=useNav(s=>s.month)
  const list=data.budgets.filter(b=>b.month===month)
  const total=list.find(b=>!b.categoryId)
  const categories=list.filter(b=>!!b.categoryId)
  const stats=summarize(view.months.get(month)??[])
  const add=()=>open({kind:'budgetEdit',scope:'category'})
  return <>
    <PanelTitle title="预算管理"/>
    <div className="panel-scroll">
      <div className="row-between mb-4"><MonthButton/><span className="muted text-xs">使用 80% 时提醒</span></div>
      {total?<BudgetCard budget={total} stats={stats}/>:<div className="card"><Empty icon={CircleGauge} title="设置月度总预算" text="已有支出会自动计入当月预算">
        <Button className="primary compact" onClick={()=>open({kind:'budgetEdit',scope:'all'})}><Plus size={16}/>设置总预算</Button>
      </Empty></div>}
      <SubTitle action={<button type="button" className="em-link inline-flex items-center gap-1" onClick={add}><Plus size={16}/>添加分类预算</button>}>分类预算</SubTitle>
      {categories.length?<div className="grid gap-3">{categories.map(b=><BudgetCard key={b.id} budget={b} stats={stats}/>)}</div>
        :<p className="help text-center py-6">为餐饮、购物等分类单独设置限额</p>}
      <p className="help mt-5">预算按月设置。分类限额与总预算分别比较，转账和独立存钱不计入支出。</p>
    </div>
  </>
}

export function BudgetEditor({id,scope}:{id?:string;scope:'category'|'all'}) {
  const {data,view}=useLedger()
  const month=useNav(s=>s.month)
  const old=data.budgets.find(x=>x.id===id)
  const options=data.categories.filter(c=>c.type==='expense'&&
    !data.budgets.some(x=>x.month===month&&x.categoryId===c.id&&x.id!==id))
  const [cat,setCat]=useState(old?.categoryId??options[0]?.id??'')
  const [value,setValue]=useState(old?editValue(old.amount):'')
  const {busy,perform}=useAction()
  const save=()=>perform(async()=>{
    requireValid(scope==='all'||cat,'请先添加可用的支出分类')
    await db.saveBudget({...identity(old),month,categoryId:scope==='all'?null:cat,amount:cents(value)})
    close()
    toast('预算已保存')
  })
  const stats=summarize(view.months.get(month)??[])
  return <>
    <PanelTitle sheet title={scope==='all'?'月度总预算':'分类预算'} right={old&&<DeleteButton label="删除预算" onClick={()=>confirmDelete('budgets',old.id,'删除此预算？','只移除当月限额，原有账单保留。')}/>}/>
    <div className="sheet-body fields">
      <div className="row-between muted text-sm"><span>{month.replace('-',' 年 ')} 月</span><span>当月已用 <Amount value={scope==='all'?stats.expense:stats.category.get(cat)??0}/></span></div>
      {scope==='category'&&(options.length?<Field label="选择分类"><ChoiceButton className="control" label="预算分类" selected={cat} items={options} choose={setCat}/></Field>:<p className="help">所有支出分类都已设置预算，可以直接编辑。</p>)}
      <Field label="预算金额"><MoneyField label="预算金额" value={value} onChange={setValue}/></Field>
      <Button className="primary wide" disabled={busy||scope==='category'&&!cat} onClick={save}><Check size={17}/>保存预算</Button>
    </div>
  </>
}


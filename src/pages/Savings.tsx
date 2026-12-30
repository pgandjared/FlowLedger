import { useState, type ReactNode } from 'react'
import {
  Plus, ChevronRight, CalendarDays, CheckCheck, Flag, PencilLine, PiggyBank, ArrowDownLeft, ArrowUpRight,
  Check, Clock3, Dot, ChevronDown, Sparkles,
} from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import dayjs from 'dayjs'
import { type ColorKey, type IconKey, type Goal, identity, newId, requireValid } from '../domain/model'
import { savingPlan } from '../domain/math'
import { cents, editValue } from '../domain/money'
import { db } from '../storage/db'
import { useLedger, open, close, confirmDelete, useAction, toast, celebrate } from '../ui/state'
import { Planet } from '../ui/art'
import { Badge, IconPicker } from '../ui/icons'
import {
  Amount, Percent, Button, DeleteButton, MoneyField, Progress, DateField, NoteField, IconButton, PanelTitle,
  SubTitle, Title, PrivacyButton, Field, ease, Segments,
} from '../ui/common'

type Plan=ReturnType<typeof savingPlan>
function Deadline({plan}:{plan:Plan}) {
  if (plan.status==='done') return <span className="tag done"><CheckCheck size={14}/>已达成</span>
  if (plan.status==='open') return <span className="tag">无期限</span>
  if (plan.status==='late') return <span className="tag late">已逾期</span>
  return <span className="tag"><Clock3 size={13}/>{plan.days===1?'今天截止':'还剩 '+plan.days+' 天'}</span>
}

function GoalCard({goal}:{goal:Goal}) {
  const {view,today,reduced}=useLedger()
  const p=savingPlan(goal,view.saved.get(goal.id)??0,today)
  return <m.section className={'goal-card card tint-'+goal.color} layout={reduced?false:'position'}
    initial={reduced?false:{opacity:0,y:9}} animate={{opacity:1,y:0}} exit={{opacity:0,scale:reduced?1:.97}}
    transition={{duration:reduced?0:.22,ease}}>
    <button type="button" className="goal-main" onClick={()=>open({kind:'goal',id:goal.id})}>
      <span className="goal-head"><Badge {...goal} large/>
        <span className="goal-name"><b className="truncate">{goal.name}</b><Deadline plan={p}/></span>
        <ChevronRight size={18}/>
      </span>
      <span className="goal-numbers">
        <span><Amount value={p.saved} roll/><small> / <Amount value={goal.target}/></small></span>
        <Percent value={p.percent}/>
      </span>
      <Progress ratio={p.saved/goal.target}/>
    </button>
    <div className="goal-foot"><span>{p.status==='done'?<><Sparkles size={15}/> 心愿已实现</>:<>还差 <Amount value={p.remaining}/></>}</span>
      <button type="button" onClick={()=>open({kind:'entry',goalId:goal.id,type:'deposit'})}><Plus size={15}/>存入</button>
    </div>
  </m.section>
}

export function Savings() {
  const {data,view}=useLedger()
  const [tab,setTab]=useState<'all'|'active'|'done'>('all')
  const active=data.goals.filter(g=>(view.saved.get(g.id)??0)<g.target)
  const done=data.goals.filter(g=>(view.saved.get(g.id)??0)>=g.target)
  const total=[...view.saved.values()].reduce((a,b)=>a+b,0)
  const list=tab==='active'?active:tab==='done'?done:[...active,...done]
  const create=()=>{setTab('all');open({kind:'goalEdit'})}
  return <div className="page savings">
    <Title actions={<button type="button" className="accent-action" onClick={create}><Plus size={17}/>新建目标</button>}>存钱</Title>
    <section className="savings-hero">
      <Planet/>
      <div className="relative">
        <div className="flex items-center"><span className="asset-label">累计已存（元）</span><PrivacyButton/></div>
        <div className="hero-amount"><Amount value={total} roll symbol={false}/></div>
        <div className="goal-counts"><span>进行中 <b>{active.length}</b></span><i/><span>已达成 <b>{done.length}</b></span></div>
      </div>
    </section>
    {!data.goals.length?<div className="card empty start-goal">
      <span className="empty-icon"><PiggyBank size={31}/></span>
      <strong>想为哪件事存钱？</strong><p>一场旅行、一台相机，或一份应急金。<br/>定下目标，看看每天需要存多少。</p>
      <Button className="primary mint-btn" onClick={create}><Plus size={17}/>新建第一个目标</Button>
    </div>:<>
      <SubTitle action={<Segments small label="目标状态" value={tab} onChange={setTab} options={[['all','全部'],['active','进行中'],['done','已达成']]}/>}>我的目标</SubTitle>
      <div className="goal-list"><AnimatePresence initial={false}>{list.map(g=><GoalCard key={g.id} goal={g}/>)}</AnimatePresence></div>
      {!list.length&&<p className="help text-center py-6">{tab==='done'?'还没有达成的目标':'暂时没有进行中的目标'}</p>}
    </>}
    <p className="help savings-help">独立存钱本 · 存取不计入日常收支或总资产</p>
  </div>
}

/** Single SVG stroke and one animation. No filter or perpetual redraw. */
function GoalRing({ratio,children}:{ratio:number;children:ReactNode}) {
  const {settings,reduced}=useLedger()
  const length=settings.hidden?0:Math.max(0,Math.min(1,ratio))
  return <div className="goal-ring">
    <svg viewBox="0 0 200 200" fill="none" aria-hidden="true">
      <circle cx="100" cy="100" r="91" stroke="var(--track)" strokeWidth="10"/>
      {!settings.hidden&&length>0&&<m.circle cx="100" cy="100" r="91" stroke="var(--tone)" strokeWidth="10" strokeLinecap="round"
        initial={reduced?false:{pathLength:0}} animate={{pathLength:length}} transition={{duration:reduced?0:.68,ease}}/>}
    </svg>
    <div className="ring-text">{children}</div>
  </div>
}

export function GoalDetail({id}:{id:string}) {
  const {view,data,today}=useLedger()
  const [limit,more]=useState(40)
  const goal=data.goals.find(x=>x.id===id)
  if (!goal) return null
  const list=view.entries.get(id)??[]
  const p=savingPlan(goal,view.saved.get(id)??0,today)
  const edit=()=>open({kind:'goalEdit',id})
  const entry=(type:'deposit'|'withdraw')=>open({kind:'entry',goalId:id,type})
  return <>
    <PanelTitle title="目标详情" right={<IconButton icon={PencilLine} label="编辑目标" onClick={edit}/>}/>
    <div className={'panel-scroll goal-detail tint-'+goal.color}>
      <div className="goal-intro"><Badge {...goal}/><h2>{goal.name}</h2><Deadline plan={p}/></div>
      <GoalRing ratio={p.saved/goal.target}>
        <span className="ring-percent"><Percent value={p.percent}/></span>
        <span className="muted">已存金额</span>
        <Amount value={p.saved} roll/>
      </GoalRing>
      <div className="target-summary">
        <div><small>目标金额</small><Amount value={goal.target}/></div>
        <div><small>{p.saved>goal.target?'超出目标':'还需存入'}</small><Amount value={p.saved>goal.target?p.saved-goal.target:p.remaining} roll/></div>
      </div>
      <div className="card plan-card">
        <div className="row-between">
          <span className="flex items-center gap-2"><CalendarDays size={16}/>{goal.deadline ? dayjs(goal.deadline).format('YYYY年M月D日')+' 截止' : '未设置截止日期'}</span>
          {p.status==='active'?<span>剩 {p.days} 天</span>:p.status==='done'?<CheckCheck size={17}/>:<button type="button" className="em-link" onClick={edit}>{p.status==='late'?'延期':'设置日期'}</button>}
        </div>
        {p.status==='active'?<>
          <div className="plan-split">
            <div><small>每日需存</small><Amount value={p.daily} roll/></div>
            <div><small>每月需存</small><Amount value={p.monthly} roll/></div>
          </div>
          <p className="help">含今天和截止日，按 {p.days} 天或 {p.months} 个自然月均摊，向上取整到分。</p>
        </>:<p className="help">{p.status==='done'?'目标已达成！取出后会按余额重新计算进度。':p.status==='late'?'截止日已过，可以继续存入，或延长计划。':'设置截止日期后，会自动计算每天和每月需存金额。'}</p>}
        {goal.note&&<p className="goal-note">{goal.note}</p>}
      </div>
      <SubTitle action={<span className="muted text-xs">{list.length} 笔</span>}>存取记录</SubTitle>
      {list.length?<div className="card entries">{list.slice(0,limit).map(e=>{
        const plus=e.type==='deposit'
        return <button type="button" className="record-row" key={e.id} onClick={()=>open({kind:'entry',id:e.id,goalId:id,type:e.type})}>
          <span className={'badge '+(plus?'tint-mint':'tint-peach')}>{plus?<ArrowDownLeft size={19}/>:<ArrowUpRight size={19}/>}</span>
          <span className="record-info"><span className="record-title"><b>{plus?'存入':'取出'}</b>{e.note&&<span className="truncate">{e.note}</span>}</span>
            <small>{dayjs(e.date).format('YYYY.MM.DD')}</small></span>
          <Amount value={e.amount} sign={plus?'+':'−'} cls={'record-value '+(plus?'income':'expense')}/>
        </button>
      })}</div>:<p className="help text-center py-5">还没有记录，存入第一笔吧</p>}
      {list.length>limit&&<button className="more-btn" type="button" onClick={()=>more(limit+40)}>加载更多</button>}
    </div>
    <div className="sticky-actions">
      <Button className="secondary" disabled={!p.saved} onClick={()=>entry('withdraw')}><ArrowUpRight size={18}/>取出</Button>
      <Button className="primary mint-btn" onClick={()=>entry('deposit')}><Plus size={19}/>存入</Button>
    </div>
  </>
}

export function GoalEditor({id}:{id?:string}) {
  const {data,view,today}=useLedger()
  const old=data.goals.find(g=>g.id===id)
  const [name,setName]=useState(old?.name??'')
  const [value,setValue]=useState(old?editValue(old.target):'')
  const [initial,setInitial]=useState('')
  const [date,setDate]=useState(old?.deadline??'')
  const [note,setNote]=useState(old?.note??'')
  const [icon,setIcon]=useState<IconKey>(old?.icon??'flag')
  const [color,setColor]=useState<ColorKey>(old?.color??'mint')
  const [expand,setExpand]=useState(false)
  const {busy,perform}=useAction()
  const save=()=>perform(async()=>{
    requireValid(name.trim(),'请填写目标名称')
    const target=cents(value)
    const first=initial?cents(initial,false,true):0
    const goal={...identity(old),name:name.trim(),target,deadline:date||null,icon,color,note:note.trim()}
    await db.saveGoal(goal,first?{...newId(),amount:first,type:'deposit',date:today,goalId:goal.id,note:'初始存入'}:undefined)
    close()
    if (!old) open({kind:'goal',id:goal.id})
    const saved=old?(view.saved.get(old.id)??0):first
    if (saved>=target&&(!old||saved<old.target)) celebrate()
    else toast(old?'目标已更新':'目标已创建')
  })
  return <>
    <PanelTitle title={old?'编辑目标':'新建目标'} right={old&&<DeleteButton label="删除目标" onClick={()=>
      confirmDelete('goals',old.id,'删除这个存钱目标？','目标及关联的所有存取记录将被永久删除。日常账单不受影响。',2)}/>}/>
    <div className="panel-scroll form-page">
      <div className="card fields">
        <Field label="目标名称"><input className="control" aria-label="目标名称" maxLength={30} value={name} placeholder="例如，去看极光" onChange={e=>setName(e.target.value)}/></Field>
        <Field label="目标金额"><MoneyField label="目标金额" value={value} onChange={setValue}/></Field>
        {!old&&<Field label="初始存入（选填）"><MoneyField label="初始存入" value={initial} onChange={setInitial}/></Field>}
        <div className="row-between deadline-row"><span>截止日期</span><DateField label="截止日期" optional date={date} onDate={setDate}/></div>
        <NoteField value={note} onChange={setNote}/>
      </div>
      <div className="card appearance">
        <button type="button" className="row-between w-full" aria-expanded={expand} onClick={()=>setExpand(!expand)}>
          <span className="flex items-center gap-3"><Badge icon={icon} color={color}/>图标与颜色</span><ChevronDown size={18} className={expand?'rotate-180':''}/>
        </button>
        {expand&&<IconPicker icon={icon} color={color} onIcon={setIcon} onColor={setColor}/>}
      </div>
      <p className="help flex items-center justify-center gap-1"><Flag size={14}/>独立记录<Dot size={12}/>不扣减账户余额</p>
    </div>
    <div className="sticky-actions"><Button className="primary mint-btn" disabled={busy} onClick={save}><Check size={17}/>{old?'保存修改':'创建目标'}</Button></div>
  </>
}


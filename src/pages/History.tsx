import { useMemo, useState } from 'react'
import { ArrowRight, Search, ReceiptText, Plus, X, ListFilter, ChevronDown } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import dayjs from 'dayjs'
import type { Payment } from '../domain/model'
import { dayLabel, groupBy, summarize, weekDay } from '../domain/math'
import { Amount, Empty, MonthButton, PanelTitle, IconButton, Segments, ease } from '../ui/common'
import { open, useLedger, useNav } from '../ui/state'
import { ChoiceButton } from '../ui/Choice'
import { Badge } from '../ui/icons'

const signs={expense:'−',income:'+',transfer:''}
export function BillRow({item}:{item:Payment}) {
  const {view}=useLedger()
  const category=item.type==='transfer'?undefined:view.categories.get(item.categoryId)
  const acc=view.accounts.get(item.accountId)
  return <button type="button" className="record-row" onClick={()=>open({kind:'payment',id:item.id})}>
    {category ? <Badge {...category}/> : <Badge icon="transfer" color="sky"/>}
    <span className="record-info">
      <span className="record-title"><b>{category?.name??'转账'}</b>{item.note&&<span className="truncate">{item.note}</span>}</span>
      <small className="truncate">{acc?.name}{item.type==='transfer'&&<><ArrowRight size={12}/> {view.accounts.get(item.toId)?.name}</>}</small>
    </span>
    <Amount sign={signs[item.type]} value={item.amount} cls={'record-value '+item.type}/>
  </button>
}

export function BillGroups({items,totalsFrom=items,year=false}:{items:Payment[];totalsFrom?:Payment[];year?:boolean}) {
  const {today}=useLedger()
  const grouped=useMemo(()=>groupBy(items,x=>x.date),[items])
  const totals=useMemo(()=>groupBy(totalsFrom,x=>x.date),[totalsFrom])
  return <div className="day-list">{[...grouped].map(([date,list])=>{
    const stats=summarize(totals.get(date)??[])
    return <section key={date} className="day card">
      <div className="day-heading">
        <span>{year?date.replaceAll('-','.'):dayLabel(date,today)} <em>{weekDay(date)}</em></span>
        <small>
          {!!stats.income&&<span>收 <Amount value={stats.income} symbol={false}/></span>}
          {!!stats.expense&&<span>支 <Amount value={stats.expense} symbol={false}/></span>}
          {!stats.income&&!stats.expense&&'账户转账'}
        </small>
      </div>
      {list.map(item=><BillRow key={item.id} item={item}/>)}
    </section>
  })}</div>
}

function MonthGroups({items}:{items:Payment[]}) {
  const {reduced}=useLedger()
  const groups=useMemo(()=>[...groupBy(items, t=>t.date.slice(0,7))],[items])
  const [limit,more]=useState(24)
  const [expanded,expand]=useState('')
  const [count,show]=useState(60)
  return <div className="month-groups">{groups.slice(0,limit).map(([month,rows])=>{
    const stats=summarize(rows)
    const visible=expanded===month
    return <div key={month}>
      <button type="button" className="card month-rollup" aria-expanded={visible} onClick={()=>{expand(visible?'':month);show(60)}}>
        <span className="row-between"><strong>{dayjs(month+'-01').format('YYYY年M月')}</strong><small>{rows.length} 笔 <ChevronDown size={16} className={visible?'rotate-180':''}/></small></span>
        <span className="month-metrics">
          <span>收入<Amount value={stats.income} cls="income"/></span>
          <span>支出<Amount value={stats.expense} cls="expense"/></span>
          <span>结余<Amount value={stats.net}/></span>
        </span>
      </button>
      <AnimatePresence initial={false}>{visible&&<m.div className="month-content" initial={{opacity:0,y:reduced?0:-6}} animate={{opacity:1,y:0}} exit={{opacity:0}} transition={{duration:reduced?0:.18,ease}}>
        <BillGroups items={rows.slice(0,count)} totalsFrom={rows}/>
        {count<rows.length&&<button type="button" className="more-btn" onClick={()=>show(count+60)}>加载本月更多账单</button>}
      </m.div>}</AnimatePresence>
    </div>
  })}
  {limit<groups.length&&<button type="button" className="more-btn" onClick={()=>more(limit+24)}>加载更多月份</button>}
  </div>
}

export function History({accountId,categoryId,period}:{accountId?:string;categoryId?:string;period?:string}) {
  const {data,view}=useLedger()
  const month=useNav(s=>s.month)
  const [account,setAccount]=useState(accountId??'')
  const [category,setCategory]=useState(categoryId??'')
  const [type,setType]=useState<string>(categoryId?view.categories.get(categoryId)?.type??'':'')
  const [search,setSearch]=useState('')
  const [scope,setScope]=useState(period==='all'?'all':period?.length===4?'year':'month')
  const [filters,setFilters]=useState(!!accountId||!!categoryId)
  const [grouping,group]=useState<'date'|'month'>('date')
  const [limit,more]=useState(60)
  const list=useMemo(()=>{
    const needle=search.trim().toLowerCase()
    const rows=scope==='all'?data.transactions:scope==='month'?view.months.get(month)??[]:data.transactions.filter(x=>x.date.startsWith(month.slice(0,4)))
    return rows.filter(x=>{
      const move=x.type==='transfer'
      if (account&&x.accountId!==account&&(!move||x.toId!==account)) return false
      if (type&&x.type!==type) return false
      if (category&&(move||x.categoryId!==category)) return false
      return !needle||[x.note,view.accounts.get(x.accountId)?.name,move?view.accounts.get(x.toId)?.name:view.categories.get(x.categoryId)?.name,x.date]
        .some(text=>text?.toLowerCase().includes(needle))
    })
  },[data,view,month,scope,account,type,category,search])
  const stats=summarize(list)
  return <>
    <PanelTitle title="全部账单" right={<IconButton label="记一笔" icon={Plus} onClick={()=>open({kind:'payment',accountId:account||undefined})}/>}/>
    <div className="panel-scroll">
      <div className="row-between filter-header">
        {scope!=='all'&&<MonthButton annual={scope==='year'}/>}
        <ChoiceButton className="plain-select" label="时间范围" selected={scope} choose={setScope}
          items={[{id:'month',name:'按月'},{id:'year',name:'按年'},{id:'all',name:'所有时间'}]}/>
        <button type="button" className="filter-toggle" data-on={!!(account||category||type)} onClick={()=>setFilters(!filters)}><ListFilter size={16}/> 筛选</button>
      </div>
      <div className="search"><Search size={17}/><input value={search} aria-label="搜索账单" placeholder="搜索备注、分类或账户" onChange={e=>setSearch(e.target.value)}/>{search&&<IconButton icon={X} label="清空搜索" onClick={()=>setSearch('')}/>}</div>
      {filters&&<div className="filters">
        <ChoiceButton label="筛选账户" selected={account} choose={setAccount} items={[{id:'',name:'全部账户'},...data.accounts]}/>
        <ChoiceButton label="筛选类型" selected={type} choose={id=>{setType(id);setCategory('')}}
          items={[{id:'',name:'全部类型'},{id:'expense',name:'支出'},{id:'income',name:'收入'},{id:'transfer',name:'转账'}]}/>
        <ChoiceButton label="筛选分类" selected={category} disabled={type==='transfer'} choose={setCategory}
          items={[{id:'',name:'全部分类'},...data.categories.filter(x=>!type||x.type===type)
            .map(c=>({...c,name:c.name+(type?'':c.type==='income'?' · 收':' · 支')}))]}/>
      </div>}
      <div className="list-summary"><span>{list.length} 笔</span><span>收入 <Amount value={stats.income}/></span><span>支出 <Amount value={stats.expense}/></span></div>
      {scope!=='month'&&<div className="mb-3"><Segments label="账单分组" value={grouping} onChange={group} small options={[['date','按日分组'],['month','按月分组']]}/></div>}
      {!list.length?<Empty icon={ReceiptText} title="没有匹配的账单" text="试试其他日期或筛选条件"/>:
        scope!=='month'&&grouping==='month'?<MonthGroups items={list}/>:<>
        <BillGroups items={list.slice(0,limit)} totalsFrom={list} year={scope!=='month'}/>
        {limit<list.length&&<button type="button" className="more-btn" onClick={()=>more(limit+60)}>加载更多</button>}
      </>}
    </div>
  </>
}


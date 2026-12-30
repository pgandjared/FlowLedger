import { useMemo, useState } from 'react'
import dayjs from 'dayjs'
import { ArrowUpRight, ArrowDownLeft, ArrowRight, ChartPie, ChevronRight, EyeOff, ChevronLeft, CircleGauge } from 'lucide-react'
import { Donut, Trend } from '../ui/charts'
import { Amount, Empty, MonthButton, Percent, Segments, SubTitle, Title, PrivacyButton, Button } from '../ui/common'
import { open, useLedger, useNav, setMonth, preference } from '../ui/state'
import { summarize, categoryShares } from '../domain/math'
import { type Category, type Payment } from '../domain/model'
import { Badge } from '../ui/icons'
import { BudgetNotice } from './Budgets'
import { DayButton, firstDay, lastDay } from '../ui/DayPicker'
import { BillRow } from './History'

const shades=['var(--iris)','var(--mint)','var(--peach)','var(--blue)','var(--rose)','var(--amber)','var(--lilac)','var(--sky)','var(--lime)']
function buckets(list:Payment[],count:number,start:number) {
  const rows=Array.from({length:count},(_,i)=>({name:String(i+1),expense:0,income:0}))
  for (const t of list) {
    if (t.type==='transfer') continue
    const i=Number(t.date.slice(start,start+2))-1
    rows[i][t.type]+=t.amount
  }
  return rows
}
function Legend(){
  return <span className="legend"><i/>收入<i/>支出</span>
}
function DayBills({day,items}:{day:string;items:Payment[]}) {
  const [limit,setLimit]=useState(60)
  const {today}=useLedger()
  return <section className="daily-bills">
    <SubTitle action={day<=today&&<button type="button" className="em-link" onClick={()=>open({kind:'payment',date:day})}>＋ 记一笔</button>}>
      当日账单 <small>{items.length} 笔</small>
    </SubTitle>
    <div className="day card">
      {items.length ? items.slice(0,limit).map(item=><BillRow key={item.id} item={item}/>)
        :<p className="daily-empty">这一天还没有账单</p>}
      {items.length>limit&&<button type="button" className="more-btn" onClick={()=>setLimit(limit+60)}>加载更多</button>}
    </div>
    {items.some(t=>t.type==='transfer')&&<p className="help text-center mt-4">转账仅展示在明细中，不计入当日收支</p>}
  </section>
}

export default function Stats() {
  const {settings,view,data,today}=useLedger()
  const month=useNav(s=>s.month)
  const [range,toggle]=useState<'day'|'month'|'year'>('month')
  const [monthType,setMonthType]=useState<Category['type']>('expense')
  const [selected,setSelected]=useState<string>()
  const [dayType,setDayType]=useState<Category['type']>()
  const day=selected??today
  const selectDay=(value:string)=>{setSelected(value);setDayType(undefined)}
  const dayMode=range==='day'
  const bills=useMemo(()=>dayMode?(view.months.get(day.slice(0,7))??[]).filter(t=>t.date===day):[],[view.months,day,dayMode])
  const type=dayMode ? dayType??(bills.some(t=>t.type==='income')&&!bills.some(t=>t.type==='expense')?'income':'expense') : monthType
  const setType=(key:Category['type'])=>dayMode?setDayType(key):setMonthType(key)
  const year=month.slice(0,4)
  const annualMode=range==='year'
  const collection=useMemo(()=>{
    const all=dayMode?[]:data.transactions.filter(t=>t.date.startsWith(year))
    const current=dayMode?bills:annualMode?all:view.months.get(month)??[]
    const stats=summarize(current)
    const parts=data.categories.filter(c=>c.type===type && stats.category.has(c.id))
      .map(c=>({...c,amount:stats.category.get(c.id)!})).sort((a,b)=>b.amount-a.amount)
    const chart=parts.length>7?[...parts.slice(0,6),{id:'others',name:'其余',amount:parts.slice(6).reduce((a,c)=>a+c.amount,0)}]:parts
    return {stats,parts,chart, daily:range!=='month'?[]:buckets(current,dayjs(month+'-01').daysInMonth(),8),monthly:dayMode?[]:buckets(all,12,5)}
  },[month,year,data,view,annualMode,type,range,dayMode,bills])
  const {stats,parts,chart,daily,monthly}=collection
  const step=(n:number)=>{
    const x=dayjs(month+'-01').add(n,annualMode?'year':'month')
    if(x.year()>=1900&&x.year()<=9999)setMonth(x.format('YYYY-MM'))
  }
  const max=parts[0]?.amount??0
  const shares=categoryShares(chart.map(x=>x.amount))
  return <div className="page analytics">
    <Title actions={<Segments small label="统计范围" options={[['day','日度'],['month','月度'],['year','年度']]} value={range} onChange={toggle}/>}>统计</Title>
    <section className="stat-summary card">
      {dayMode?<div className="stat-period stat-day">
        <button type="button" aria-label="上一天" disabled={day===firstDay} onClick={()=>selectDay(dayjs(day).subtract(1,'day').format('YYYY-MM-DD'))}><ChevronLeft size={19}/></button>
        <DayButton day={day} onSelect={selectDay}/>
        <button type="button" aria-label="下一天" disabled={day===lastDay} onClick={()=>selectDay(dayjs(day).add(1,'day').format('YYYY-MM-DD'))}><ChevronRight size={19}/></button>
        <PrivacyButton/>
      </div>:<div className="stat-period">
        <button type="button" aria-label="上一期" onClick={()=>step(-1)}><ChevronLeft size={19}/></button>
        <MonthButton annual={annualMode}/>
        <button type="button" aria-label="下一期" onClick={()=>step(1)}><ChevronRight size={19}/></button>
        <PrivacyButton/>
      </div>}
      <div className="summary-net"><small>{dayMode?'当日':annualMode?'年度':'月度'}结余（元）</small><Amount value={stats.net} roll symbol={false}/></div>
      <div className="stat-split"><span><small><ArrowDownLeft size={14}/>收入</small><Amount value={stats.income} roll/></span>
        <span><small><ArrowUpRight size={14}/>支出</small><Amount value={stats.expense} roll/></span></div>
    </section>
    {range==='month'&&<><BudgetNotice/><button type="button" className="stats-budget" onClick={()=>open({kind:'budgets'})}><CircleGauge size={17}/> 月度与分类预算 <ArrowRight size={16}/></button></>}
    {settings.hidden?<div className="card mt-4"><Empty icon={EyeOff} title="金额和图表已隐藏" text="显示金额后可查看消费分析">
      <Button className="secondary compact" onClick={()=>preference({hidden:false})}>显示金额</Button>
    </Empty></div>:<>
      <section className="card chart-card">
        <SubTitle action={<Segments small label="分析类型" options={[['expense','支出'],['income','收入']]} value={type} onChange={setType}/>}>分类占比</SubTitle>
        {parts.length?<div className="category-stats">
          <div className="donut-row">
            <div className="donut-box">
              <Donut parts={chart} palette={shades}/>
              <div className="donut-center"><span>占比最高</span><Percent value={shares[0]}/></div>
            </div>
            <div className="chart-key">{chart.map((p,i)=><div key={p.id}><i style={{background:shades[i]}}/><span className="truncate">{p.name}</span><Percent value={shares[i]} roll={false}/></div>)}</div>
          </div>
          {!dayMode&&<><div className="rank-title">{type==='expense'?'支出':'收入'}排行</div>
          {parts.map((p,i)=><button type="button" key={p.id} className="rank-row" onClick={()=>open({kind:'history',categoryId:p.id,period:annualMode?year:month})}>
            <Badge {...p}/><span className="rank-body"><span className="row-between"><b className="truncate">{p.name}</b><Amount value={p.amount}/></span>
              <span className="rank-line"><i style={{background:shades[Math.min(6,i)],width:p.amount/max*100+'%'}}/></span>
            </span><ChevronRight size={16}/>
          </button>)}</>}
        </div>:<Empty icon={ChartPie} title={(dayMode?'当日还没有':'本期还没有')+(type==='expense'?'支出':'收入')} text="转账和独立存钱不参与收支统计">
          {!dayMode&&<button className="em-link" type="button" onClick={()=>open({kind:'payment',type})}>记一笔</button>}</Empty>}
      </section>
      {range==='month'&&<section className="card chart-card">
        <SubTitle action={<Legend/>}>每日趋势</SubTitle>
        <Trend key={month} rows={daily} unit="日"/>
      </section>}
      {!dayMode&&<><section className="card chart-card">
        <SubTitle action={<Legend/>}>{year} 年收支对比</SubTitle>
        <Trend key={year} rows={monthly} bar unit="月"/>
      </section>
      <p className="help text-center mt-4">仅统计收支账单 · 点按分类查看明细</p></>}
    </>}
    {dayMode&&<DayBills key={day} day={day} items={bills}/>}
  </div>
}


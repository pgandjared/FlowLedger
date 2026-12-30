import { ArrowDownLeft, ArrowUpRight, ChevronRight, ChartPie, PiggyBank, Plus, Wallet, ArrowRight } from 'lucide-react'
import { useNav, useLedger, open, navigate } from '../ui/state'
import { Amount, MonthButton, PrivacyButton, Progress, SubTitle, TextLink, Title, Percent } from '../ui/common'
import { LightWave, EmptyReceipt } from '../ui/art'
import { percent, budgetState, summarize } from '../domain/math'
import { BillGroups } from './History'
import { BudgetNotice } from './Budgets'

export function Home() {
  const {view,settings,data,today}=useLedger()
  const month=useNav(s=>s.month)
  const list=view.months.get(month)??[]
  const stats=summarize(list)
  const budget=data.budgets.find(x=>x.month===month && x.categoryId===null)
  const budgetInfo=budget?budgetState(budget,stats):null
  const total=data.goals.reduce((s,g)=>s+g.target,0)
  const saved=[...view.saved.values()].reduce((s,v)=>s+v,0)
  const bLink=()=>open({kind:'budgets'})
  const sLink=()=>navigate('savings')
  const current=month===today.slice(0,7)

  return <div className="page home-page">
    <Title actions={<MonthButton/>}><span className="brand"><img src="/mark.svg" alt=""/>流光账本</span></Title>
    <section className="asset-card">
      <LightWave/>
      <div className="relative">
        <div className="row-between">
          <div className="flex items-center"><span className="asset-label">总资产（元）</span><PrivacyButton/></div>
          <button type="button" className="account-link" onClick={()=>open({kind:'accounts'})}><Wallet size={14}/> 账户 <ChevronRight size={13}/></button>
        </div>
        <button type="button" className="hero-amount" onClick={()=>open({kind:'accounts'})} aria-label="查看账户余额">
          <Amount value={view.assets} roll symbol={false}/>
        </button>
      </div>
      <button type="button" className="asset-grid" onClick={()=>navigate('stats')}>
        <span><small><ArrowDownLeft size={13}/>{current?'本月':'当月'}收入</small><Amount value={stats.income} symbol={false} roll/></span>
        <span><small><ArrowUpRight size={13}/>{current?'本月':'当月'}支出</small><Amount value={stats.expense} symbol={false} roll/></span>
        <span><small><i/>{current?'本月':'当月'}结余</small><Amount value={stats.net} symbol={false} roll/></span>
      </button>
    </section>

    <div className="home-tiles">
      <button type="button" className={'tile card tint-iris '+(budgetInfo?.status??'')} onClick={bLink}>
        <span className="tile-head"><ChartPie size={18}/>月度预算<ChevronRight size={15}/></span>
        {budgetInfo?<>
          <span className="tile-value"><Amount value={Math.abs(budgetInfo.left)} roll/></span>
          <span className="tile-meta"><span>{budgetInfo.left<0?'已超支':budgetInfo.left===0?'已用完':'可用余额'}</span>
            {!settings.hidden&&<span>已用 {budgetInfo.percent}%</span>}</span>
          <Progress ratio={budgetInfo.ratio}/>
        </>:<>
          <span className="tile-setup"><Plus size={17}/>设置预算</span><span className="tile-hint">掌握每月花销</span>
        </>}
      </button>
      <button type="button" className="tile card tint-mint" onClick={sLink}>
        <span className="tile-head"><PiggyBank size={19}/>存钱进度<ChevronRight size={15}/></span>
        {total>0?<>
          <span className="tile-value"><Amount value={saved} roll/></span>
          <span className="tile-meta"><span>累计已存</span><Percent value={percent(saved,total)}/></span>
          <Progress ratio={saved/total}/>
        </>:<>
          <span className="tile-setup"><Plus size={17}/>开启存钱</span><span className="tile-hint">为心愿攒一笔</span>
        </>}
      </button>
    </div>
    <BudgetNotice monthly/>
    <SubTitle action={<TextLink onClick={()=>open({kind:'history'})}>全部账单</TextLink>}>最近账单</SubTitle>
    {list.length ? <BillGroups items={list.slice(0,6)} totalsFrom={list}/> :
      <div className="card empty new-start"><EmptyReceipt/>
        <strong>{data.transactions.length?'这个月还没有账单':'从第一笔开始'}</strong>
        <p>{data.transactions.length?'选个其他月份看看，或记下这月的收支':'记下日常收支，看看钱都花在哪儿'}</p>
        <button type="button" className="em-link inline-flex items-center gap-1" onClick={()=>open({kind:'payment'})}>记一笔 <ArrowRight size={16}/></button>
      </div>}
  </div>
}


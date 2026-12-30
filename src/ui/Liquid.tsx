import { memo, useLayoutEffect, useRef, type KeyboardEvent } from 'react'
import { Glass, TabBar } from 'glisse'
import { House, ChartNoAxesColumnIncreasing, PiggyBank, UserRound, Plus, Check } from 'lucide-react'
import { close, navigate, open, useLedger, useNav, type Page } from './state'
import { Amount, PanelTitle } from './common'
import { Badge } from './icons'
import type { useMaterial } from './material'

const tabs = [
  {value:'home',label:'首页',icon:<House />},
  {value:'stats',label:'统计',icon:<ChartNoAxesColumnIncreasing />},
  {value:'new',label:'',icon:null},
  {value:'savings',label:'存钱',icon:<PiggyBank />},
  {value:'me',label:'我的',icon:<UserRound />},
]
// Modern engines size all slots together using a container query. Older
// WebViews get a resize-only fallback. Never measure on a scroll or drag.
function useSlots(count:number,padding=0) {
  const ref=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    if(CSS.supports('width','1cqw'))return
    const track=ref.current!
    const fit=(width:number)=>track.style.setProperty('--slot-w',Math.max(1,(width-padding)/count)+'px')
    fit(track.clientWidth)
    const resize=new ResizeObserver(([entry])=>fit(entry.contentRect.width))
    resize.observe(track)
    return ()=>resize.disconnect()
  },[count,padding])
  return ref
}

export const LiquidDock=memo(function LiquidDock({mode}:{mode:ReturnType<typeof useMaterial>}){
  const page=useNav(s=>s.page)
  const track=useSlots(5,12)
  const activate=(id:string)=>{
    // The gap is an action, never a route. Dragging across it must not create a bill.
    if(id==='new' || id===page || !tabs.some(t=>t.value===id))return
    navigate(id as Page)
  }
  function moveAcrossAction(event:KeyboardEvent<HTMLDivElement>) {
    if((event.key==='ArrowRight' && page==='stats') || (event.key==='ArrowLeft' && page==='savings')){
      event.stopPropagation()
      event.preventDefault()
      const next=page==='stats'?3:1
      activate(tabs[next].value)
      track.current?.querySelectorAll<HTMLButtonElement>('button.lg-tab')[next]?.focus()
    }
  }
  return <nav className="liquid-nav" aria-label="主导航">
    <div className="liquid-track" ref={track}>
      {mode==='flat' ? <div className="flat-tabs">{tabs.map(t=>t.value==='new'?<span key="new"/>:
        <button type="button" key={t.value} aria-current={page===t.value?'page':undefined} onClick={()=>activate(t.value)}>
          {t.icon}<small>{t.label}</small>
        </button>)}</div> :
        <TabBar key={mode} className="flow-tabs" aria-label="页面" items={tabs}
          value={page} onKeyDownCapture={moveAcrossAction} onValueChange={activate}/>}
    </div>
    <button type="button" aria-label="记账" className="flow-add" onClick={()=>open({kind:'payment'})}>
      {mode==='glass'?<Glass aria-hidden="true" className="add-jewel" data-glisse-refraction="off" interactive tint="#7467ff">
        <Plus size={30}/>
      </Glass>:<span className="add-jewel"><Plus size={30}/></span>}
      <small>记账</small>
    </button>
  </nav>
})

export function AccountList({selected,label,choose}:{selected:string;label:string;choose:(value:string)=>void}) {
  const {data,view}=useLedger()
  return <>
    <PanelTitle sheet title={label==='记账账户'?'选择账户':label}/>
    <div className="sheet-body account-list-body">
      <div className="choices" role="group" aria-label={label}>
        {data.accounts.map(a=><button key={a.id} type="button" aria-pressed={a.id===selected}
          onClick={()=>{choose(a.id);close()}}>
          <Badge {...a}/><span className="truncate">{a.name}</span>
          <Amount value={view.balances.get(a.id)??0}/>
          <span className="choose-check">{a.id===selected&&<Check size={19}/>}</span>
        </button>)}
      </div>
    </div>
  </>
}

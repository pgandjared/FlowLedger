import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, lazy, Suspense, memo } from 'react'
import { AnimatePresence, m, MotionConfig, useReducedMotion } from 'motion/react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Capacitor, registerPlugin, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { App as AndroidApp } from '@capacitor/app'
import {
  CheckCircle2, AlertCircle, Sparkles, EyeOff, Eye,
} from 'lucide-react'
import { db, nativeLedger } from './storage/db'
import { localDate, indexData } from './domain/math'
import { LedgerContext, useLedger, useNav, type OpenLayer, type Page, close, navigate, setMonth, toast } from './ui/state'
import { MonthPicker, ease, PanelTitle, Button } from './ui/common'
import { DayPicker } from './ui/DayPicker'
import { ChoiceList } from './ui/Choice'
import { LiquidDock, AccountList } from './ui/Liquid'
import { useMaterial } from './ui/material'
import { SheetSurface } from './ui/SheetSurface'
import { Home } from './pages/Home'
import { History } from './pages/History'
import { Savings, GoalDetail, GoalEditor } from './pages/Savings'
import { PaymentEditor, EntryEditor } from './pages/Payment'
import { BudgetEditor, Budgets } from './pages/Budgets'
import { About, Me } from './pages/Me'
const DataLayer=lazy(()=>import('./pages/DataLayer'))
const Stats=lazy(()=>import('./pages/Stats'))
const surface=registerPlugin<{setSurface:(options:{light:boolean;reduced:boolean})=>Promise<void>}>('LedgerAppearance')
const sheetKinds=['choice','chooseAccount','payment','entry','budgetEdit','export','month','calendar','clear']
const moneyKinds=['payment','entry','goalEdit','budgetEdit','accountEdit']

const Current=memo(function Current({page}:{page:Page}) {
  switch(page) {
    case 'home':return <Home/>
    case 'stats':return <Suspense fallback={<div className="stat-loading"><div/><div/></div>}><Stats/></Suspense>
    case 'savings':return <Savings/>
    case 'me':return <Me/>
  }
})
function LayerView({layer:p}:{layer:OpenLayer}) {
  switch(p.kind) {
    case 'choice':return <ChoiceList {...p}/>
    case 'chooseAccount':return <AccountList {...p}/>
    case 'month':return <MonthPicker annual={p.annual}/>
    case 'calendar':return <DayPicker day={p.day} onSelect={p.onSelect} forBill={p.forBill} maxDate={p.maxDate}/>
    case 'history':return <History accountId={p.accountId} categoryId={p.categoryId} period={p.period}/>
    case 'payment':return <PaymentEditor id={p.id} type={p.type} accountId={p.accountId} categoryId={p.categoryId} date={p.date}/>
    case 'goal':return <GoalDetail id={p.id}/>
    case 'goalEdit':return <GoalEditor id={p.id}/>
    case 'entry':return <EntryEditor id={p.id} goalId={p.goalId} type={p.type}/>
    case 'budgets':return <Budgets/>
    case 'budgetEdit':return <BudgetEditor id={p.id} scope={p.scope}/>
    case 'about':return <About/>
    default:return <Suspense fallback={<div className="empty muted">正在打开…</div>}><DataLayer layer={p}/></Suspense>
  }
}
function Layer({layer,active}:{layer:OpenLayer;active:boolean}) {
  const {settings,reduced}=useLedger()
  const [reveal,setReveal]=useState(false)
  const shell=useRef<HTMLElement>(null)
  const isEditing=moneyKinds.includes(layer.kind)&&'id' in layer&&!!layer.id
  const sheet=sheetKinds.includes(layer.kind)
  const dialog=layer.kind==='confirm'
  const offset=dialog?{scale:.94,opacity:0}:{x:32,opacity:0}
  useEffect(()=>{
    if(active) shell.current?.focus({preventScroll:true})
  },[active])
  const content=settings.hidden && isEditing && !reveal?<>
        <PanelTitle title="金额已隐藏" sheet={sheet}/>
        <div className="empty privacy-gate"><span className="empty-icon"><EyeOff size={26}/></span>
          <p>修改时需要显示这笔金额，退出编辑后会继续隐藏。</p>
          <Button className="primary" onClick={()=>setReveal(true)}><Eye size={18}/>本次显示并编辑</Button></div>
      </>:<LayerView layer={layer}/>
  if(sheet)return <SheetSurface active={active} kind={layer.kind}>{content}</SheetSurface>
  return <m.div className={'layer '+(dialog?'over':'full-layer')} data-kind={layer.kind} inert={!active} initial={false}
    exit={{pointerEvents:'none'}}>
    {dialog&&<m.div className="scrim" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:reduced?0:.17}} onClick={()=>active&&close()}/>}
    <m.section tabIndex={-1} ref={shell} role="dialog" aria-modal="true"
      className={dialog?'confirm-modal':'panel'}
      initial={reduced?false:offset} animate={{x:0,y:0,scale:1,opacity:1}} exit={reduced?{opacity:0}:offset}
      transition={{duration:reduced?0:.19,ease}}>{content}</m.section>
  </m.div>
}

function Notices() {
  const notice=useNav(s=>s.toast)
  const celebration=useNav(s=>s.celebration)
  const {reduced}=useLedger()
  const [show,setShow]=useState(false)
  useEffect(()=>{
    if(!celebration)return
    setShow(true)
    const timer=setTimeout(()=>setShow(false),2300)
    return ()=>clearTimeout(timer)
  },[celebration])
  return <>
    <AnimatePresence>{notice&&!show&&<m.div className={'toast '+(notice.success?'':'error')} role="status" key={notice.key}
      initial={{opacity:0,y:-9}} animate={{opacity:1,y:0}} exit={{opacity:0}} transition={{duration:reduced?0:.17}}>
      {notice.success?<CheckCircle2 size={18}/>:<AlertCircle size={18}/>}{notice.message}
    </m.div>}</AnimatePresence>
    <AnimatePresence>{show&&<m.div className="celebrate" role="status" initial={{opacity:0,scale:.86}} animate={{opacity:1,scale:1}} exit={{opacity:0}} transition={{ease,duration:reduced?0:.25}}>
      {!reduced&&Array.from({length:15},(_,i)=><m.i key={i} style={{background:['var(--mint)','var(--iris)','var(--amber)'][i%3]}}
        initial={{opacity:1,x:0,y:0}} animate={{x:Math.cos(i*2.4)*140,y:Math.sin(i*2.4)*112-22,rotate:i*54,opacity:0}} transition={{ease:'easeOut',duration:.91}}/>)}
      <Sparkles size={32}/><strong>目标达成！</strong><span>每一笔积累都算数</span>
    </m.div>}</AnimatePresence>
  </>
}

function handleBack(){
  const nav=useNav.getState()
  if (nav.layers.length) close()
  else if (nav.page!=='home') navigate('home')
  else if (Capacitor.isNativePlatform()) void AndroidApp.minimizeApp().catch(()=>toast('请使用系统手势返回桌面',false))
}
function usePlatform(theme:'dark'|'light'|undefined,reduced:boolean) {
  const [today,setToday]=useState(localDate)
  useLayoutEffect(()=>{
    if(!theme)return
    document.documentElement.dataset.theme=theme
    document.querySelector('meta[name=theme-color]')?.setAttribute('content',theme==='dark'?'#0b0d12':'#f3f5fb')
    if(Capacitor.isNativePlatform()) {
      void surface.setSurface({light:theme==='light',reduced})
        .then(()=>SystemBars.setStyle({style:theme==='dark'?SystemBarsStyle.Dark:SystemBarsStyle.Light})).catch(()=>{})
    }
  },[theme,reduced])
  useEffect(()=>{
    const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();handleBack()}}
    const refresh=()=>{
      const next=localDate()
      if (next===today)return
      const nav=useNav.getState()
      if(!nav.layers.length&&nav.month===today.slice(0,7))setMonth(next.slice(0,7))
      setToday(next)
    }
    window.addEventListener('keydown',onKey)
    document.addEventListener('visibilitychange',refresh)
    const timer=setInterval(refresh,60_000)
    const listener=Capacitor.isNativePlatform()?AndroidApp.addListener('backButton',handleBack):null
    return ()=>{
      window.removeEventListener('keydown',onKey)
      document.removeEventListener('visibilitychange',refresh)
      clearInterval(timer)
      void listener?.then(x=>x.remove())
    }
  },[today])
  return today
}

const noUpdates=()=>()=>{}
const emptySnapshot=()=>undefined
export function LedgerApp() {
  const initial=useLiveQuery(()=>db.snapshot(),[])
  const committed=useSyncExternalStore(nativeLedger?.subscribe??noUpdates,nativeLedger?.last??emptySnapshot)
  const snapshot=committed??initial
  const page=useNav(s=>s.page)
  const layers=useNav(s=>s.layers)
  const systemReduce=useReducedMotion()
  const reduced=!!systemReduce||!!snapshot?.settings.reduced
  const mode=useMaterial(reduced)
  const today=usePlatform(snapshot?.settings.theme,reduced)
  const data=snapshot?.data
  const view=useMemo(()=>data?indexData(data):null,[data])
  const value=useMemo(()=>snapshot&&view?{...snapshot,view,today,reduced}:null,[snapshot,view,today,reduced])
  if (!value)return <div className="splash"><img src="/mark.svg" alt="流光账本"/></div>
  return <LedgerContext.Provider value={value}>
    <MotionConfig reducedMotion={reduced?'always':'never'}>
      <div className="app" data-reduced={reduced} data-private={value.settings.hidden} data-native={!!nativeLedger}
        data-mode={mode} data-glisse-refraction={mode==='glass'?'on':'off'}>
        <div className="main-shell" inert={layers.length>0}>
          <main className="page-scroll" key={page}>
            <Current page={page}/>
          </main>
          <LiquidDock mode={mode}/>
        </div>
        <AnimatePresence>{layers.map((p,i)=><Layer key={p.key} layer={p} active={i===layers.length-1}/>)}</AnimatePresence>
        <Notices/>
      </div>
    </MotionConfig>
  </LedgerContext.Provider>
}

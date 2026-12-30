import { createContext, useContext, useRef, useState } from 'react'
import { create } from 'zustand'
import type { Data, Entry, Payment, Settings, Category, TableName } from '../domain/model'
import { humanError } from '../domain/model'
import { indexData, localMonth } from '../domain/math'
import { db } from '../storage/db'

export type Page = 'home'|'stats'|'savings'|'me'
export type Choice={id:string;name:string} & Partial<Pick<Category,'icon'|'color'>>
type Layer =
  | {kind:'history'; categoryId?:string; accountId?:string; period?:string}
  | {kind:'payment'; id?:string; type?:Payment['type']; accountId?:string; categoryId?:string; date?:string}
  | {kind:'goal'; id:string}
  | {kind:'goalEdit'; id?:string}
  | {kind:'entry'; goalId:string; id?:string; type:Entry['type']}
  | {kind:'month'; annual?:boolean}
  | {kind:'calendar'; day:string; onSelect:(date:string)=>void; forBill?:boolean; maxDate?:string}
  | {kind:'choice'; label:string; selected:string; items:Choice[]; choose:(value:string)=>void}
  | {kind:'chooseAccount'; label:string; selected:string; choose:(value:string)=>void}
  | {kind:'accounts'}
  | {kind:'accountEdit'; id?:string}
  | {kind:'categories'; type?:Category['type']}
  | {kind:'categoryEdit'; id?:string; type:Category['type']}
  | {kind:'budgets'}
  | {kind:'budgetEdit'; id?:string; scope:'all'|'category'}
  | {kind:'backup'}
  | {kind:'export'}
  | {kind:'import'}
  | {kind:'clear'}
  | {kind:'about'}
  | {kind:'confirm'; title:string; message:string; label:string; onConfirm:()=>Promise<void>; danger?:boolean}

export type OpenLayer = Layer & { key:number }
interface Nav {
  page:Page
  month:string
  layers:OpenLayer[]
  toast:{message:string; key:number; success:boolean}|null
  celebration:number
  navigate:(page:Page)=>void
  selectMonth:(month:string)=>void
  open:(panel:Layer)=>void
  close:(count?:number)=>void
  notify:(message:string, success?:boolean)=>void
  celebrate:()=>void
}
let next=0
let toastTimer:ReturnType<typeof setTimeout>
export const useNav=create<Nav>((set)=>({
  page:'home',month:localMonth(),layers:[],toast:null,celebration:0,
  navigate:page=>set({page,layers:[]}),
  selectMonth:month=>set({month}),
  open:panel=>set(s=>({layers:[...s.layers,{...panel,key:++next}]})),
  close:(count=1)=>set(s=>({layers:s.layers.slice(0,-count)})),
  celebrate:()=>set({celebration:++next}),
  notify:(message,success=true)=>{
    clearTimeout(toastTimer)
    set({toast:{message,success,key:++next}})
    toastTimer=setTimeout(()=>set({toast:null}),success?2100:3700)
  },
}))
export const open = (panel:Layer) => useNav.getState().open(panel)
export const close = (n=1) => useNav.getState().close(n)
export const toast = (message:string, success=true) => useNav.getState().notify(message,success)
export const navigate = (page:Page) => useNav.getState().navigate(page)
export const setMonth = (month:string) => useNav.getState().selectMonth(month)
export const celebrate = () => useNav.getState().celebrate()
export const report = (e:unknown) => toast(humanError(e),false)
export function preference(update:Partial<Settings>) {
  void db.setPreference(update).catch(report)
}

export function confirmDelete(table:TableName,id:string,title:string,message='删除后无法撤回。',count=1) {
  open({kind:'confirm', title,message,label:'确认删除',danger:true,onConfirm:async()=>{
    await db.remove(table,id)
    close(count+1)
    toast('已删除')
  }})
}

interface Context {
  data:Data
  settings:Settings
  today:string
  view:ReturnType<typeof indexData>
  reduced:boolean
}
export const LedgerContext = createContext<Context|null>(null)
export const useLedger = () => useContext(LedgerContext)!

/** Disable repeat submits synchronously, including taps before the next React render. */
export function useAction() {
  const lock=useRef(false)
  const [busy,setBusy]=useState(false)
  const perform=async (fn:()=>Promise<void>)=>{
    if (lock.current) return
    lock.current=true
    setBusy(true)
    try {await fn()} catch(e) {report(e)} finally {
      lock.current=false
      setBusy(false)
    }
  }
  return {busy,perform}
}

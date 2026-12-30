import { create } from 'zustand'

// Device rendering preference only. Ledger snapshots and backups stay portable.
type Finish='glass'|'frost'
const key='flowledger:material'
function initial():Finish {
  try {return localStorage.getItem(key)==='frost'?'frost':'glass'}
  catch {return 'glass'}
}
export const useFinish=create<{mode:Finish;select:(value:Finish)=>void}>(set=>({
  mode:initial(),
  select:mode=>{
    set({mode})
    try {localStorage.setItem(key,mode)} catch { /* Still usable in this session. */ }
  },
}))

const capable=typeof CSS!=='undefined' && CSS.supports('backdrop-filter','blur(1px)')
  && CSS.supports('color','color-mix(in srgb,white,black)')
export function useMaterial(reduced:boolean) {
  const finish=useFinish(s=>s.mode)
  return reduced || !capable ? 'flat' : finish
}


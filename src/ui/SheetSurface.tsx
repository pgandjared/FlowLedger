import { useEffect, useLayoutEffect, useRef, type PointerEvent, type ReactNode } from 'react'
import { usePresence } from 'motion/react'
import { close, useLedger } from './state'

const easing='cubic-bezier(.2,.82,.23,1)'
const below='translate3d(0,100%,0)'
const neutral='translate3d(0,0,0)'
type Swipe={id:number;start:number;last:number;at:number;speed:number;distance:number}

// Animate just the surface & scrim. There is no layout projection, DOM copy or
// offscreen editor, and an inactive layer keeps its own in-progress form state.
export function SheetSurface({active,kind,children}:{active:boolean;kind:string;children:ReactNode}) {
  const {reduced}=useLedger()
  const [present,remove]=usePresence()
  const panel=useRef<HTMLElement>(null)
  const shade=useRef<HTMLDivElement>(null)
  const swipe=useRef<Swipe|null>(null)
  const motion=useRef<Animation|null>(null)
  const enabled=active && present
  const instant=reduced||typeof Element.prototype.animate!=='function'
  // Presence records exits in the parent's layout effect. In zero-motion mode
  // signal removal after that commit, even if no further render happens.
  useEffect(()=>{
    if(!present&&instant)remove?.()
  },[instant,present,remove])
  useLayoutEffect(()=>{
    if(instant)return
    const node=panel.current!
    const start=node.style.transform||neutral
    const slide=node.animate({transform:present?[below,neutral]:[start,below]},
      {duration:present?245:185,easing:present?easing:'cubic-bezier(.32,.02,.62,1)',fill:'backwards'})
    const fade=shade.current!.animate({opacity:present?[0,1]:[1,0]},
      {duration:present?165:185,fill:'backwards'})
    motion.current=slide
    if(!present){
      node.style.transform=below
      shade.current!.style.opacity='0'
      slide.onfinish=()=>remove?.()
    }
    return ()=>{
      slide.onfinish=null
      motion.current?.cancel()
      fade.cancel()
    }
  },[present,remove,instant])
  useEffect(()=>{
    if(!enabled)return
    const node=panel.current!
    // Allow the first style and layout pass to be batched with paint. Skip
    // focus if a fast tap has already selected an input in the editor.
    const focus=()=>{
      if(node.isConnected&&!node.contains(document.activeElement))node.focus({preventScroll:true})
    }
    if(instant){focus();return}
    let frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(focus)})
    return ()=>cancelAnimationFrame(frame)
  },[enabled,instant])
  function begin(e:PointerEvent<HTMLElement>){
    if(!enabled||!e.isPrimary||e.button!==0)return
    const target=e.target as Element
    if(!target.closest('.handle,.sheet-title')||target.closest('button,input,a,select'))return
    motion.current?.cancel()
    e.currentTarget.setPointerCapture(e.pointerId)
    swipe.current={id:e.pointerId,start:e.clientY,last:e.clientY,at:e.timeStamp,speed:0,distance:0}
  }
  function move(e:PointerEvent<HTMLElement>){
    const s=swipe.current
    if(!s||s.id!==e.pointerId||!enabled)return
    s.speed=(e.clientY-s.last)/Math.max(1,e.timeStamp-s.at)
    s.at=e.timeStamp
    s.last=e.clientY
    s.distance=Math.max(0,e.clientY-s.start)
    e.currentTarget.style.transform='translate3d(0,'+s.distance*.8+'px,0)'
  }
  function end(e:PointerEvent<HTMLElement>){
    const s=swipe.current
    if(!s||s.id!==e.pointerId)return
    swipe.current=null
    if(enabled&&e.type==='pointerup'&&(s.distance>105||(s.distance>42&&s.speed>.5&&e.timeStamp-s.at<90))){
      close()
      return
    }
    const el=e.currentTarget
    if(s.distance&&!reduced&&el.animate)motion.current=el.animate({transform:[el.style.transform,neutral]},{duration:185,easing})
    el.style.transform=''
  }
  if(instant&&!present)return null
  return <div className="layer over" inert={!enabled} data-kind={kind}>
    <div ref={shade} className="scrim" onClick={()=>enabled&&close()}/>
    <section className="sheet" role="dialog" aria-modal="true" tabIndex={-1} ref={panel}
      onPointerDown={begin} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
      <div aria-hidden="true" className="handle"/>
      {children}
    </section>
  </div>
}


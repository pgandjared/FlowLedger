import { useRef, type CSSProperties, type PointerEvent } from 'react'

type Track={id:number;left:number;size:number;from:number;sliding:boolean;index:number}

// A single thumb shared by the options. The hot path only updates a transform.
// Native button clicks and keyboard navigation still work without a gesture.
export function Segments<T extends string>({value,options,onChange,small=false,label}:{
  value:T;options:readonly (readonly [T,string])[];onChange:(value:T)=>void;small?:boolean;label:string
}) {
  const selected=Math.max(0,options.findIndex(([key])=>key===value))
  const track=useRef<Track|null>(null)
  const suppressClick=useRef(false)
  const thumb=useRef<HTMLSpanElement>(null)
  function begin(e:PointerEvent<HTMLDivElement>){
    if(!e.isPrimary||e.button!==0)return
    suppressClick.current=false
    const {left,width}=e.currentTarget.getBoundingClientRect()
    track.current={id:e.pointerId,left,from:e.clientX,size:width/options.length,sliding:false,index:selected}
  }
  function move(e:PointerEvent<HTMLDivElement>){
    const t=track.current
    if(!t||e.pointerId!==t.id)return
    if(!t.sliding){
      if(Math.abs(t.from-e.clientX)<6)return
      e.currentTarget.setPointerCapture(t.id)
      e.currentTarget.dataset.sliding='true'
      t.sliding=true
    }
    const pos=Math.max(0,Math.min((e.clientX-t.left)/t.size-.5,options.length-1))
    t.index=Math.round(pos)
    thumb.current!.style.setProperty('--slide',pos*100+'%')
  }
  function finish(e:PointerEvent<HTMLDivElement>){
    const t=track.current
    if(!t||e.pointerId!==t.id)return
    track.current=null
    if(!t.sliding)return
    delete e.currentTarget.dataset.sliding
    thumb.current!.style.removeProperty('--slide')
    suppressClick.current=true
    if(e.type==='pointerup'&&t.index!==selected)onChange(options[t.index][0])
  }
  return <div className={'segments'+(small?' small':'')} role="group" aria-label={label}
    style={{'--count':options.length,'--selected':selected*100+'%'} as CSSProperties}
    onPointerDown={begin} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
    onKeyDown={e=>{
      if(!['ArrowRight','ArrowLeft'].includes(e.key))return
      e.preventDefault()
      const i=(selected+(e.key==='ArrowRight'?1:-1)+options.length)%options.length
      e.currentTarget.querySelectorAll('button')[i].focus()
      onChange(options[i][0])
    }}>
    <span ref={thumb} aria-hidden="true" className="segment-active"/>
    {options.map(([key,title])=><button type="button" key={key} aria-pressed={value===key} onClick={e=>{
      if(!e.detail||!suppressClick.current)onChange(key)
      suppressClick.current=false
    }}>{title}</button>)}
  </div>
}


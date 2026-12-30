import { useLayoutEffect, useRef } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { close, open, type Choice } from './state'
import { PanelTitle } from './common'
import { Badge } from './icons'

type Options={label:string;selected:string;items:Choice[];choose:(id:string)=>void}

export function ChoiceButton({className='',disabled=false,...opts}:Options & {className?:string;disabled?:boolean}){
  const name=opts.items.find(item=>item.id===opts.selected)?.name??opts.label
  return <button type="button" aria-label={opts.label} aria-haspopup="dialog" disabled={disabled}
    className={'choice-button '+className} onClick={()=>open({kind:'choice',...opts})}>
    <span className="truncate">{name}</span><ChevronDown size={14}/>
  </button>
}

export function ChoiceList({label,selected,items,choose}:Options){
  const list=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    const node=list.current!
    const current=node.querySelector<HTMLElement>('[aria-pressed=true]')
    if(current)node.scrollTop=Math.max(0,current.offsetTop-(node.clientHeight-current.offsetHeight)/2)
  },[])
  return <>
    <PanelTitle sheet title={label}/>
    <div className="sheet-body option-body" ref={list}>
      <div className="choices option-list" role="group" aria-label={label}>
        {items.map(({id,name,icon,color})=><button type="button" key={id} aria-pressed={id===selected}
          onClick={()=>{choose(id);close()}}>
          {icon&&color&&<Badge icon={icon} color={color}/>}
          <span>{name}</span>
          <span className="choose-check">{id===selected&&<Check size={19}/>}</span>
        </button>)}
      </div>
    </div>
  </>
}


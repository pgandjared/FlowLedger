import { memo, useId, useMemo, useState, type PointerEvent } from 'react'
import { decimal } from '../domain/money'

const tau=Math.PI*2
const point=(a:number,r:number)=>[80+Math.sin(a)*r,80-Math.cos(a)*r].map(n=>n.toFixed(4)).join(' ')

/** Rounded annular sectors. Limit both the gutter and radius on tiny slices. */
function sector(start:number, size:number) {
  const gap=Math.min(.016,size*.14)
  const a=start+gap,b=start+size-gap
  const R=74,r=56,c=Math.min(4,(b-a)*r*.37)
  const outer=c/R,inner=c/r
  return [
    'M',point(a,R-c),'Q',point(a,R),point(a+outer,R),
    'A',R,R,0,Number(b-a-2*outer>Math.PI),1,point(b-outer,R),
    'Q',point(b,R),point(b,R-c),'L',point(b,r+c),
    'Q',point(b,r),point(b-inner,r),
    'A',r,r,0,Number(b-a-2*inner>Math.PI),0,point(a+inner,r),
    'Q',point(a,r),point(a,r+c),'Z',
  ].join(' ')
}

export function Donut({parts,palette}:{parts:{id:string;amount:number}[];palette:string[]}) {
  const sum=parts.reduce((n,x)=>n+x.amount,0)
  let position=0
  return <svg viewBox="0 0 160 160" width="100%" height="100%" aria-hidden="true">
    {parts.length===1?<circle cx="80" cy="80" r="65" fill="none" stroke={palette[0]} strokeWidth="18"/>
      :parts.map((row,i)=>{
        const delta=tau*(row.amount/sum)
        const path=sector(position,delta)
        position+=delta
        return <path key={row.id} d={path} fill={palette[i]}/>
      })}
  </svg>
}

type Cost={name:string;expense:number;income:number}
type Series='income'|'expense'
const series:Series[]=['income','expense']
const colors={income:'var(--mint)',expense:'var(--rose)'}
const tickMoney=(n:number)=>{
  const y=n/100
  for (const [scale,unit] of [[1e12,'万亿'],[1e8,'亿'],[1e4,'万'],[1e3,'k']] as const) {
    if(y>=scale) return +(y/scale).toFixed(2)+unit
  }
  return String(+y.toFixed(2))
}

function scaleTop(rows:Cost[]) {
  const peak=Math.max(...rows.flatMap(r=>[r.income,r.expense]))
  if (!peak) return 10000
  const step=Math.max(peak/4,1)
  const base=10**Math.floor(Math.log10(step))
  const mult=[1,1.25,1.5,2,2.5,3,4,5,6,7.5,8,10].find(n=>base*n>=step)??10
  return 4*Math.ceil(mult*base)
}

const W=300,H=145
const xPos=(i:number,n:number,bars:boolean)=>W*(bars?(i+.5)/n:i/(n-1))
const yPos=(value:number,max:number)=>H*(1-value/max)
const Plot=memo(function Plot({rows,max,bar}:{rows:Cost[];max:number;bar:boolean}){
  const guid=useId()
  const step=W/rows.length
  return <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" width="100%" height="100%" aria-hidden="true">
    {series.map(key=>{
      const color=colors[key]
      if(bar) return <g key={key} fill={color}>{rows.map((row,i)=>{
        const height=H*row[key]/max
        return <rect key={i} x={step*(i+(key==='income'?.17:.53))} width={step*.3}
          rx={Math.min(height/2,2.5)} y={H-height} height={height}/>
      })}</g>
      const fill=guid+key
      const line=rows.map((row,i)=>{
        const x=xPos(i,rows.length,false),y=yPos(row[key],max)
        if(!i) return `M0 ${y}`
        const mid=(x+xPos(i-1,rows.length,false))/2
        return `C${mid} ${yPos(rows[i-1][key],max)} ${mid} ${y} ${x} ${y}`
      }).join(' ')
      return <g key={key}>
        <defs><linearGradient id={fill} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor={color} stopOpacity=".25"/><stop offset="1" stopColor={color} stopOpacity=".01"/>
        </linearGradient></defs>
        <path d={line+` L${W} ${H} H0Z`} fill={`url(#${fill})`}/>
        <path d={line} stroke={color} fill="none" strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>
      </g>
    })}
  </svg>
})

export const Trend=memo(function Trend({rows,bar=false,unit}:{rows:Cost[];bar?:boolean;unit:string}) {
  const [selected,select]=useState<number|null>(null)
  const max=useMemo(()=>scaleTop(rows),[rows])
  const count=rows.length
  const clamp=(i:number)=>Math.max(0,Math.min(count-1,i))
  const index=clamp(selected??0)
  const focus=rows[index]
  const left=(i:number)=>xPos(i,count,bar)/W*100+'%'
  const choose=(e:PointerEvent<HTMLDivElement>)=>{
    const box=e.currentTarget.getBoundingClientRect()
    const pos=(e.clientX-box.left)/box.width
    select(clamp(bar?Math.floor(pos*count):Math.round(pos*(count-1))))
  }
  const value=focus.name+unit+' 收入 ¥'+decimal(focus.income)+' 支出 ¥'+decimal(focus.expense)
  return <div className="chart-area">
    <div className="plot" role="slider" aria-label={bar?'按月查看收支':'按日查看收支'} tabIndex={0}
      aria-valuemin={1} aria-valuemax={count} aria-valuenow={index+1} aria-valuetext={value}
      onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);choose(e)}}
      onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))choose(e)}}
      onPointerCancel={()=>select(null)} onBlur={()=>select(null)}
      onKeyDown={e=>{
        if(e.key==='ArrowLeft'||e.key==='ArrowRight')select(clamp(index+(e.key==='ArrowLeft'?-1:1)))
        else if(e.key==='Home')select(0)
        else if(e.key==='End')select(count-1)
        else return
        e.preventDefault()
      }}>
      {[0,1,2,3,4].map(i=><div className="plot-grid" key={i} style={{bottom:i*25+'%'}}>
        <span>{tickMoney(max/4*i)}</span>
      </div>)}
      <Plot rows={rows} bar={bar} max={max}/>
      {rows.map((row,i)=>bar || i===0 || i===count-1 || ((i+1)%5===0 && count-1-i>=3)
        ? <span key={i} className="plot-x" style={{left:left(i)}}>{row.name}</span>:null)}
      {selected!==null&&<div className="plot-marker" style={{left:left(index)}}>
        {!bar&&series.map(key=><i key={key} style={{background:colors[key],top:yPos(focus[key],max)/H*100+'%'}}/>)}
      </div>}
    </div>
    {selected!==null&&<div className="plot-detail" style={index<count/2?{right:0}:{left:40}}>
      <b>{focus.name}{unit}</b>
      <span>收入　¥{decimal(focus.income)}</span><span>支出　¥{decimal(focus.expense)}</span>
    </div>}
  </div>
})


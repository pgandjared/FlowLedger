import type { ReactNode, CSSProperties, ButtonHTMLAttributes } from 'react'
import { useState } from 'react'
import NumberFlow from '@number-flow/react'
import { Button as GlassButton } from 'glisse'
import { useMaterial } from './material'
export { Segments } from './Segments'
import { ChevronDown, ChevronLeft, ChevronRight, X, Eye, EyeOff, Trash2, CalendarDays, type LucideIcon, Check } from 'lucide-react'
import dayjs from 'dayjs'
import { decimal } from '../domain/money'
import { localMonth } from '../domain/math'
import { useLedger, open, close, preference, setMonth, useNav } from './state'

export const ease = [0.21, 0.83, 0.32, 1] as const
const timing = {duration:410,easing:'cubic-bezier(.2,.75,.32,1)'}
const moneyFormat = {minimumFractionDigits:2,maximumFractionDigits:2}
export function Amount({value,sign='',symbol=true,roll=false,cls=''}:{
  value:number;sign?:string;symbol?:boolean;roll?:boolean;cls?:string
}) {
  const {settings,reduced} = useLedger()
  if (settings.hidden) return <span className={'num masked '+cls} aria-label="金额已隐藏">••••</span>
  const prefix = (value<0?'−':sign) + (symbol?'¥':'')
  const abs = Math.abs(value)
  const len = String(Math.floor(abs/100)).length
  const style={'--digits':len} as CSSProperties
  return <span className={'num '+cls} style={style}>{prefix && <span className="currency">{prefix}</span>}
    {roll && !reduced && abs < 100_000_000_000_000
      ? <NumberFlow value={abs/100} locales="zh-CN" transformTiming={timing} spinTiming={timing} format={moneyFormat}/>
      : decimal(abs)}
  </span>
}
export function Percent({value,roll=true}:{value:number;roll?:boolean}) {
  const {settings,reduced}=useLedger()
  if (settings.hidden) return <span className="num masked">••</span>
  return <span className="num">{roll&&!reduced?<NumberFlow value={value} suffix="%" transformTiming={timing} spinTiming={timing}/>:value+'%'}</span>
}
export function PrivacyButton({className=''}:{className?:string}) {
  const {settings}=useLedger()
  const Icon=settings.hidden?EyeOff:Eye
  return <button type="button" className={'eye icon-btn '+className} aria-label={settings.hidden?'显示金额':'隐藏金额'} onClick={()=>preference({hidden:!settings.hidden})}><Icon size={18}/></button>
}
export function Progress({ratio}:{ratio:number}) {
  const {settings}=useLedger()
  const scaleX=settings.hidden ? 0 : Math.max(0,Math.min(1,ratio))
  return <div className="progress" aria-hidden="true"><div style={{transform:'scaleX('+scaleX+')'}}/></div>
}

export function IconButton({icon:Icon,label,className='',size=20,...props}:{
  icon:LucideIcon;label:string;size?:number
}&ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" aria-label={label} className={'icon-btn '+className} {...props}><Icon size={size}/></button>
}
export function Button({className='',children,...props}:ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={'btn '+className} {...props}>{children}</button>
}
export function Title({children,actions}:{children:ReactNode;actions?:ReactNode}) {
  return <header className="page-title"><h1>{children}</h1><div className="flex items-center gap-2">{actions}</div></header>
}
export function SubTitle({children,action}:{children:ReactNode;action?:ReactNode}) {
  return <div className="row-between section-title"><h2>{children}</h2>{action}</div>
}
export function TextLink({children,onClick,arrow=true}:{children:ReactNode;onClick:()=>void;arrow?:boolean}) {
  return <button type="button" className="text-link" onClick={onClick}>{children}{arrow&&<ChevronRight size={15}/>}</button>
}
export function PanelTitle({title,right,sheet=false}:{title:string;right?:ReactNode;sheet?:boolean}) {
  return <div className={'panel-title'+(sheet?' sheet-title':'')}>
    <div className="justify-self-start"><IconButton icon={sheet?X:ChevronLeft} size={sheet?20:24} label={sheet?'关闭':'返回'} onClick={()=>close()} /></div>
    <h2>{title}</h2><div className="justify-self-end">{right}</div>
  </div>
}
export function DeleteButton({onClick,label='删除'}:{onClick:()=>void;label?:string}) {
  return <IconButton icon={Trash2} size={19} className="danger" label={label} onClick={onClick}/>
}
export function Empty({icon:Icon,title,text,children}:{icon:LucideIcon;title:string;text?:string;children?:ReactNode}) {
  return <div className="empty"><span className="empty-icon"><Icon size={27}/></span>
    <strong>{title}</strong>{text && <p>{text}</p>}{children}</div>
}
export function Field({label,children,extra}:{label:string;children:ReactNode;extra?:ReactNode}) {
  return <label className="field"><span className="field-label">{label}{extra}</span>{children}</label>
}
export function DateField({date,onDate,optional=false,max, label='日期'}:{date:string;onDate:(val:string)=>void;optional?:boolean;max?:string;label?:string}) {
  return <div className="relative flex items-center gap-1">
    <button type="button" className="date-trigger" aria-label={label} aria-haspopup="dialog" data-date={date}
      onClick={()=>open({kind:'calendar',day:date,onSelect:onDate,maxDate:max,forBill:!!max})}>
      <CalendarDays size={17}/><span>{date ? dayjs(date).format('YYYY年M月D日') : '无期限'}</span>
    </button>
    {optional && date && <IconButton label="清除截止日期" size={15} icon={X} onClick={()=>onDate('')}/>}
  </div>
}
export function MoneyField({value,onChange,label='金额',placeholder='0.00',signed=false}:{
  value:string;onChange:(value:string)=>void;label?:string;placeholder?:string;signed?:boolean
}) {
  return <div className="money-field"><span>¥</span><input type="text" inputMode="decimal" maxLength={signed?13:12} aria-label={label}
    value={value} onChange={e=>onChange(e.target.value.replace('。','.'))} placeholder={placeholder} autoComplete="off"/>
    {signed&&<button type="button" aria-label="切换正负" onClick={()=>onChange(value.startsWith('-')?value.slice(1):'-'+value)}>±</button>}</div>
}

export function Switch({checked,onClick,label}:{checked:boolean;onClick:()=>void;label:string}) {
  return <button type="button" className="switch" role="switch" aria-checked={checked} aria-label={label} onClick={onClick}><span/></button>
}
export function MonthButton({annual=false}:{annual?:boolean}) {
  const month=useNav(s=>s.month)
  const mode=useMaterial(useLedger().reduced)
  const label=annual?'选择年份':'选择月份'
  const title=annual?month.slice(0,4)+'年':dayjs(month+'-01').format('YYYY年M月')
  const action=()=>open({kind:'month',annual})
  const content=<><span>{title}</span><ChevronDown size={15}/></>
  return mode==='glass' ?
    <GlassButton className="flow-month" type="button" data-glisse-refraction="off" aria-label={label} onClick={action}>{content}</GlassButton>:
    <button className="period-btn fallback-month" type="button" aria-label={label} onClick={action}>{content}</button>
}

export function MonthPicker({annual=false}:{annual?:boolean}) {
  const month=useNav(s=>s.month)
  const [year,choose]=useState(Number(month.slice(0,4)))
  const current=localMonth()
  const apply=(x:string)=>{setMonth(x);close()}
  return <>
    <PanelTitle title={annual?'选择年份':'选择月份'} sheet right={<button type="button" className="em-link" onClick={()=>apply(current)}>{annual?'今年':'本月'}</button>}/>
    <div className="sheet-body">
      <div className="row-between year-pick">
        <IconButton icon={ChevronLeft} label="上一年" disabled={year<=1900} onClick={()=>choose(year-1)}/>
        <strong>{year} 年</strong>
        <IconButton icon={ChevronRight} label="下一年" disabled={year>=9999} onClick={()=>choose(year+1)}/>
      </div>
      <div className="month-grid">{Array.from({length:12},(_,i)=>{
        const x=annual ? String(Math.max(1900,Math.min(9988,year-5))+i)+month.slice(4) : year+'-'+String(i+1).padStart(2,'0')
        return <button key={x} type="button" aria-pressed={month===x} onClick={()=>apply(x)}>{annual?x.slice(0,4):i+1+'月'}{x===month&&<Check size={14}/>}</button>
      })}</div>
    </div>
  </>
}
export function NoteField({value,onChange,placeholder='添加备注（选填）'}:{value:string;onChange:(v:string)=>void;placeholder?:string}) {
  return <input type="text" className="control" value={value} aria-label="备注" onChange={e=>onChange(e.target.value)} placeholder={placeholder} maxLength={250}/>
}

import { useMemo, useState } from 'react'
import dayjs from 'dayjs'
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { close, open, useLedger } from './state'
import { IconButton, PanelTitle } from './common'

export const firstDay='1900-01-01'
export const lastDay='9999-12-31'
type Selection={day:string;onSelect:(value:string)=>void;forBill?:boolean;maxDate?:string}
const format=(day:string)=>dayjs(day).format('YYYY年M月D日')
const weekdays=['一','二','三','四','五','六','日']

export function DayButton({day,onSelect,forBill=false}:Selection) {
  const show=()=>open({kind:'calendar',day,onSelect,forBill})
  return <button type="button" className={forBill?'date-trigger':'period-btn day-trigger'}
    aria-label={forBill?'记账日期':'选择日期'} aria-haspopup="dialog" data-date={day} onClick={show}>
    {forBill&&<CalendarDays size={17}/>}
    <span>{format(day)}</span>
    {!forBill&&<ChevronDown size={15}/>}
  </button>
}

/** A local-calendar date stays a YYYY-MM-DD string from selection through persistence. */
export function DayPicker({day,onSelect,forBill=false,maxDate}:Selection) {
  const {today}=useLedger()
  const max=maxDate??(forBill?today:lastDay)
  const yesterday=dayjs(today).subtract(1,'day').format('YYYY-MM-DD')
  const [cursor,setCursor]=useState((day||today).slice(0,7))
  const [mode,show]=useState<'days'|'months'|'years'>('days')
  const year=Number(cursor.slice(0,4))
  const days=useMemo(()=>{
    const first=dayjs(cursor+'-01')
    const start=first.subtract((first.day()+6)%7,'day')
    return Array.from({length:42},(_,i)=>{
      const d=start.add(i,'day')
      return {date:d.format('YYYY-MM-DD'),n:d.date(),thisMonth:d.month()===first.month(),year:d.year()}
    })
  },[cursor])
  const choose=(date:string)=>{
    if(date<firstDay || date>max)return
    onSelect(date)
    close()
  }
  const maxYear=Number(max.slice(0,4))
  const yearBase=Math.max(1900,Math.min(maxYear-11,year-5))
  const changeYear=(n:number)=>setCursor(Math.min(maxYear,Math.max(1900,n))+cursor.slice(4))
  const shift=(n:number)=>{
    if(mode==='days')setCursor(dayjs(cursor+'-01').add(n,'month').format('YYYY-MM'))
    else changeYear(year+n*(mode==='years'?12:1))
  }
  const disabledBack=mode==='days'?cursor==='1900-01':mode==='years'?yearBase===1900:year===1900
  const disabledNext=mode==='days'?cursor>=max.slice(0,7):mode==='years'?yearBase+11>=maxYear:year===maxYear
  return <>
    <PanelTitle sheet title="选择日期" right={<div className="calendar-shortcuts">
      {forBill&&<button type="button" onClick={()=>choose(yesterday)}>昨天</button>}
      <button type="button" onClick={()=>choose(today)}>今天</button>
    </div>}/>
    <div className="sheet-body calendar">
      <div className="row-between calendar-heading">
        <IconButton label={mode==='days'?'上个月':mode==='months'?'上一年':'上一个十二年'} icon={ChevronLeft} disabled={disabledBack} onClick={()=>shift(-1)}/>
        <button type="button" onClick={()=>show(mode==='days'?'months':mode==='months'?'years':'months')}>
          {mode==='days'?dayjs(cursor+'-01').format('YYYY年M月'):mode==='months'?year+'年':yearBase+' – '+(yearBase+11)+'年'}
          <ChevronDown size={15}/>
        </button>
        <IconButton label={mode==='days'?'下个月':mode==='months'?'下一年':'下一个十二年'} icon={ChevronRight} disabled={disabledNext} onClick={()=>shift(1)}/>
      </div>
      {mode==='days'?<>
        <div className="calendar-week" aria-hidden="true">{weekdays.map(w=><span key={w}>{w}</span>)}</div>
        <div className="calendar-days" key={cursor} role="group" aria-label="日期">
          {days.map(({date,n,thisMonth,year:y})=>y<1900||y>9999 ? <span key={date}/> :
            <button key={date} type="button" data-date={date} data-neighbor={!thisMonth}
              aria-label={format(date)} aria-current={date===today?'date':undefined}
              aria-pressed={date===day} disabled={date>max} onClick={()=>choose(date)}>
              <span>{n}</span>
            </button>)}
        </div>
      </>:<div className="month-grid calendar-options" key={mode+year}>
        {Array.from({length:12},(_,i)=>{
          if(mode==='years') {
            const y=yearBase+i
            return <button key={y} type="button" aria-pressed={year===y} onClick={()=>{changeYear(y);show('months')}}>{y}年</button>
          }
          const month=year+'-'+String(i+1).padStart(2,'0')
          return <button type="button" key={month} disabled={month>max.slice(0,7)} aria-pressed={month===cursor}
            onClick={()=>{setCursor(month);show('days')}}>{i+1}月</button>
        })}
      </div>}
    </div>
  </>
}


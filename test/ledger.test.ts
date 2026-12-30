import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FlowDB } from '../src/storage/db'
import { isPristine, merged } from '../src/domain/integrity'
import {
  type Goal, type Entry, type Payment, type Budget, type Snapshot, freshData, defaultSettings, newId,
} from '../src/domain/model'
import { cents, decimal, keypad, editValue } from '../src/domain/money'
import { savingPlan, indexData, budgetState, summarize, validateEntries, categoryShares, percent } from '../src/domain/math'
import { createBackup, parseFile, readBackup, csv, isLocked } from '../src/storage/backup'

const base = freshData()
const [a,b] = base.accounts
const [food] = base.categories
const wage = base.categories.find(x=>x.type==='income')!
const goal:Goal = {...newId(),name:'旅行',color:'mint',icon:'island',target:10001,deadline:'2028-03-01',note:''}
const record = (amount:number, type:Entry['type']='deposit', date='2028-02-28'):Entry =>
  ({...newId(),goalId:goal.id,amount,type,date,note:''})
const item = {accountId:a.id, date:'2028-02-28', note:''}
const expense:Payment = {...newId(),...item,type:'expense',amount:100,categoryId:food.id}
const income:Payment = {...newId(),...item,type:'income',amount:5500,categoryId:wage.id}
const transfer:Payment = {...newId(),...item,type:'transfer',amount:1600,toId:b.id}
const total:Budget = {...newId(), month:'2028-02',categoryId:null, amount:125}

describe('金额、时间、预算',()=>{
  it.each([['0.29',29],['1.1',110],['0.01',1],['999999999.99',99999999999],['24.',2400]])('精确到分 %s',(text,value)=>{
    expect(cents(text as string)).toBe(value)
    expect(cents(editValue(value as number))).toBe(value)
  })
  it.each(['','-20','0','1.333','1e2','1234567890','NaN','Infinity',' 0.001'])('拒绝 %s',text=>expect(()=>cents(text)).toThrow())
  it('支持负期初与键盘边界',()=>{
    expect(cents('-9.42',true,true)).toBe(-942)
    expect(cents('0',true,true)).toBe(0)
    expect(decimal(-360001)).toBe('-3,600.01')
    expect(keypad('', '.')).toBe('0.')
    expect(keypad('1.92','3')).toBe('1.92')
    expect(keypad('1.92','back')).toBe('1.9')
    expect(keypad('999999999','0')).toBe('999999999')
  })
  it('跨月含今日和截止日，闰年向上取整',()=>{
    expect(savingPlan(goal,0,'2028-02-28')).toMatchObject({days:3,months:2,daily:3334,monthly:5001,remaining:10001})
    expect(savingPlan(goal,10_000,'2028-03-01')).toMatchObject({status:'active',days:1,daily:1,percent:99.9})
    expect(savingPlan({...goal,deadline:'2029-01-01'},0,'2028-12-31')).toMatchObject({days:2,months:2})
  })
  it('无期限、达成、超额、逾期不产生虚假建议',()=>{
    expect(savingPlan({...goal,deadline:null},100,'2029-01-01')).toMatchObject({status:'open',daily:0})
    expect(savingPlan(goal,20000,'2029-01-01')).toMatchObject({status:'done',percent:100,remaining:0,monthly:0})
    expect(savingPlan(goal,300,'2029-01-01')).toMatchObject({status:'late',daily:0,monthly:0})
  })
  it('拒绝历史透支',()=>{
    expect(()=>validateEntries([record(300),record(100,'withdraw','2028-02-27')])).toThrow(/取出/)
  })
  it('按最大余数分配小数，分类显示合计为 100%，存钱进度不会提前到 100%',()=>{
    expect(categoryShares([1,1,1])).toEqual([33.4,33.3,33.3])
    expect(categoryShares([1,2,3,4,5,7,13]).reduce((n,p)=>n+Math.round(p*10),0)).toBe(1000)
    expect(categoryShares([])).toEqual([])
    expect(percent(12500,20000)).toBe(62.5)
    expect(percent(999999,1000000)).toBe(99.9)
  })
  it('分类和总预算只统计实际支出，含临界预警',()=>{
    const stats=summarize([expense,income,transfer])
    expect(stats).toMatchObject({expense:100,income:5500,net:5400})
    expect(budgetState(total,stats)).toMatchObject({status:'near',percent:80,left:25})
    expect(budgetState({...total,amount:100,categoryId:food.id},stats).status).toBe('full')
    expect(budgetState({...total,amount:99},stats)).toMatchObject({status:'over',left:-1})
    expect(budgetState({...total,amount:999},stats).status).toBe('ok')
  })
})

describe('IndexedDB 事务、去重、恢复',()=>{
  let db:FlowDB
  beforeEach(async ()=>{
    db=new FlowDB(crypto.randomUUID())
    await db.open()
  })
  afterEach(async ()=>{vi.restoreAllMocks();await db.delete()})
  it('记账和偏好设置均要求严格持久化',async()=>{
    const durability:string[]=[]
    const capture=()=>{
      const tx=Dexie.currentTransaction?.idbtrans
      if(tx)durability.push(tx.durability)
    }
    db.meta.hook('updating',capture)
    await db.savePayment(expense)
    await db.setPreference({hidden:true})
    expect(durability).toEqual(['strict','strict'])
    db.meta.hook('updating').unsubscribe(capture)
  })
  it('新装和清空后的初始记录相同，不受字段顺序影响',async()=>{
    const original=(await db.snapshot()).data
    expect(isPristine(original)).toBe(true)
    await db.saveAccount({...a,opening:1})
    expect(isPristine((await db.snapshot()).data)).toBe(false)
    await db.reset()
    const reset=(await db.snapshot()).data
    expect(isPristine(reset)).toBe(true)
    expect(merged(original,reset).conflicts).toBe(0)
  })
  it('读写持久化，转账只改变两个账户，编辑和删除可回溯',async()=>{
    await db.saveAccount({...a,opening:1000})
    await db.savePayment(expense); await db.savePayment(income); await db.savePayment(transfer)
    await db.setPreference({hidden:true,theme:'light'})
    db.close(); await db.open()
    const {data,settings} = await db.snapshot()
    const view=indexData(data)
    expect(settings.hidden).toBe(true)
    expect(view.assets).toBe(6400)
    expect(view.balances.get(a.id)).toBe(4800)
    expect(view.balances.get(b.id)).toBe(1600)
    expect(data.transactions).toHaveLength(3)
    await db.savePayment({...transfer,amount:900})
    expect(indexData((await db.snapshot()).data).balances.get(b.id)).toBe(900)
    await expect(db.remove('accounts',b.id)).rejects.toThrow(/账单/)
    await expect(db.remove('categories',food.id)).rejects.toThrow(/分类/)
    await db.remove('transactions',transfer.id)
    expect(indexData((await db.snapshot()).data).balances.get(a.id)).toBe(6400)
    await db.remove('accounts',b.id)
  })
  it('排除同账户、错误分类、重复预算和不存在的目标',async()=>{
    await expect(db.savePayment({...transfer,toId:a.id})).rejects.toThrow(/不同/)
    await expect(db.savePayment({...income,categoryId:food.id})).rejects.toThrow(/分类/)
    await expect(db.saveEntry(record(123))).rejects.toThrow(/删除/)
    await db.saveBudget(total)
    await expect(db.saveBudget({...total,...newId()})).rejects.toThrow(/预算/)
    await db.saveBudget({...total,...newId(),categoryId:food.id})
    await expect(db.remove('categories',food.id)).rejects.toThrow(/关联/)
    await expect(db.saveBudget({...total,...newId(),categoryId:wage.id})).rejects.toThrow(/支出/)
  })
  it('存取独立于账户，允许撤销达成，防止删除造成透支，目标级联清理',async()=>{
    const first=record(goal.target)
    await db.saveGoal(goal,first)
    await db.saveEntry(record(1,'withdraw'))
    const {data}=await db.snapshot()
    expect(indexData(data).assets).toBe(0)
    expect(data.transactions).toHaveLength(0)
    expect(indexData(data).saved.get(goal.id)).toBe(10000)
    await expect(db.remove('entries',first.id)).rejects.toThrow(/取出/)
    await expect(db.saveEntry(record(10001,'withdraw'))).rejects.toThrow(/取出/)
    await db.remove('goals',goal.id)
    expect((await db.snapshot()).data.entries).toHaveLength(0)
  })
  it('并发取出会串行检查余额',async()=>{
    await db.saveGoal(goal,record(100))
    const list=await Promise.allSettled([db.saveEntry(record(70,'withdraw')),db.saveEntry(record(70,'withdraw'))])
    expect(list.filter(x=>x.status==='fulfilled')).toHaveLength(1)
    expect(indexData((await db.snapshot()).data).saved.get(goal.id)).toBe(30)
  })
  it('完整备份含设置和自定义数据，多次合并无重复，同 ID 冲突保留本机',async()=>{
    await db.saveAccount({...a,opening:120})
    await db.saveCategory({...food,name:'食物'})
    await db.savePayment(expense);await db.saveBudget(total);await db.saveGoal(goal,record(312))
    await db.setPreference({reduced:true})
    const snap=await db.snapshot()
    const backup=await readBackup(parseFile(await createBackup(snap)))
    await db.reset()
    await db.restore(backup.snap,'replace')
    expect(await db.snapshot()).toEqual(snap)
    await db.savePayment({...expense,amount:800})
    expect(await db.restore(snap,'merge')).toBe(0)
    expect((await db.snapshot()).data.transactions).toEqual([{...expense,amount:800}])
  })
  it('同一文件精确去重并拒绝冲突 UUID、孤立记录和错误日期',async()=>{
    const raw=JSON.parse(await createBackup(await db.snapshot()))
    raw.data.transactions=[expense,expense]
    expect((await readBackup(raw)).duplicates).toBe(1)
    raw.data.transactions=[expense,{...expense,amount:77}]
    await expect(readBackup(raw)).rejects.toThrow(/冲突/)
    raw.data.transactions=[{...expense,accountId:crypto.randomUUID()}]
    await expect(readBackup(raw)).rejects.toThrow(/账户/)
    raw.data.transactions=[{...expense,date:'2029-02-29'}]
    await expect(readBackup(raw)).rejects.toThrow(/日期/)
    expect((await db.snapshot()).data.transactions).toHaveLength(0)
  })
  it('模拟批量写入中途失败，旧账本原子回滚',async()=>{
    await db.savePayment(income)
    const before=await db.snapshot()
    const other={...before,data:{...before.data,transactions:[expense]}}
    const inject=()=>{throw new Error('模拟存储故障')}
    db.transactions.hook('creating',inject)
    await expect(db.restore(other,'replace')).rejects.toThrow(/存储故障/)
    expect(await db.snapshot()).toEqual(before)
    db.transactions.hook('creating').unsubscribe(inject)
  })
})

describe('文件安全',()=>{
  const snap:Snapshot={settings:defaultSettings,data:{...freshData(),transactions:[{...expense,note:'测试机密'}]}}
  const pw='云上旅行 + 2028'
  it('密码备份可还原，密文随机化，错误密码与损坏文件均被拒绝',async()=>{
    const text=await createBackup(snap,pw)
    const raw=JSON.parse(text)
    expect(isLocked(raw)).toBe(true)
    expect(text).not.toContain('测试机密')
    expect(text).not.toContain(pw)
    expect((await readBackup(raw,pw)).snap).toEqual(snap)
    expect(await createBackup(snap,pw)).not.toEqual(text)
    await expect(readBackup(raw,'wrong-password')).rejects.toThrow(/密码/)
    raw.payload=(raw.payload[0]==='Q'?'A':'Q')+raw.payload.slice(1)
    await expect(readBackup(raw,pw)).rejects.toThrow(/损坏/)
    await expect(createBackup(snap,'123')).rejects.toThrow(/8/)
  },15000)
  it('CSV 带 BOM、转账双方、转义引号与公式前缀',()=>{
    const text=csv({...base, transactions:[transfer,{...expense,note:'=A1,"内容"\n换行'}]})
    expect(text.startsWith('\uFEFF')).toBeTruthy()
    expect(text).toContain('"微信钱包","支付宝"')
    expect(text).toContain('"\'=A1,""内容""\n换行"')
    expect(text).toContain('"16.00"')
  })
})


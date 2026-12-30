import { beforeEach, describe, expect, it, vi } from 'vitest'
import { newId, freshData, type Entry, type Goal, type Payment } from '../src/domain/model'
import { createBackup, parseFile, readBackup } from '../src/storage/backup'
import { indexData } from '../src/domain/math'
import { NativeLedger, type NativeStore, type Change } from '../src/storage/native'

class TestStore implements NativeStore {
  revision=0
  settings?:string
  rows: Change['puts']=[]
  changes: Change[]=[]
  fail=false
  async read() {
    return structuredClone({revision:this.revision,settings:this.settings,rows:this.rows})
  }
  async commit(change:Change) {
    if (this.revision!==change.revision) throw {code:'STALE'}
    if (this.fail) throw new Error('full')
    this.changes.push(change)
    const map=new Map((change.replace?[]:this.rows).map(row=>[row[0]+row[1],row]))
    for (const [kind,id] of change.removes) map.delete(kind+id)
    for (const row of change.puts) map.set(row[0]+row[1],row)
    this.rows=[...map.values()]
    this.revision++
    this.settings=change.settings
  }
}
const [from,to]=freshData().accounts
const category=freshData().categories[0]
const bill:Payment={...newId(),type:'expense',accountId:from.id,categoryId:category.id,amount:999,date:'2028-02-29',note:'甲，"乙"\\\n🌲'}
const goal:Goal={...newId(),name:'出行',icon:'plane',color:'mint',note:'',target:3000,deadline:null}
const entry=(amount:number,type:Entry['type']='deposit'):Entry=>({...newId(),type,amount,date:bill.date,goalId:goal.id,note:''})

describe('Android 事务与已提交视图',()=>{
  let store:TestStore
  let db:NativeLedger
  beforeEach(async()=>{
    store=new TestStore()
    db=new NativeLedger(store)
    await Promise.all([db.snapshot(),db.snapshot()])
  })
  it('初始化一次，记账只提交单行，重开保留金额和隐私偏好',async()=>{
    expect(store.revision).toBe(1)
    await db.savePayment(bill)
    expect(store.changes.at(-1)).toMatchObject({replace:false,puts:[['transactions',bill.id,expect.any(String)]]})
    await db.setPreference({theme:'light',hidden:true})
    expect(store.changes.at(-1)?.puts).toHaveLength(0)
    const next=await new NativeLedger(store).snapshot()
    expect(next.data.transactions).toEqual([bill])
    expect(next.settings).toMatchObject({theme:'light',hidden:true})
  })
  it('同步提交失败不刷新页面，不污染上次状态，下次仍可写',async()=>{
    const listener=vi.fn()
    const off=db.subscribe(listener)
    const initial=db.last()
    store.fail=true
    await expect(db.savePayment(bill)).rejects.toThrow(/未能保存/)
    expect(db.last()).toBe(initial)
    expect(listener).not.toHaveBeenCalled()
    store.fail=false
    await db.savePayment(bill)
    expect(listener).toHaveBeenCalledOnce()
    off()
    await db.setPreference({hidden:true})
    expect(listener).toHaveBeenCalledOnce()
  })
  it('旧窗口不能用过时的账本覆盖最新提交',async()=>{
    const stale=new NativeLedger(store)
    await stale.snapshot()
    await db.savePayment(bill)
    await expect(stale.reset()).rejects.toThrow(/重新打开/)
    expect((await new NativeLedger(store).snapshot()).data.transactions).toEqual([bill])
  })
  it('转账同时调整两账户，关联记录存在时保护删除',async()=>{
    await db.saveAccount({...from,opening:5000})
    const transfer:Payment={...newId(),accountId:from.id,toId:to.id,type:'transfer',amount:1500,date:bill.date,note:''}
    await db.savePayment(transfer)
    await expect(db.savePayment({...transfer,toId:from.id})).rejects.toThrow(/不同/)
    await expect(db.remove('accounts',to.id)).rejects.toThrow(/关联/)
    const balances=indexData((await new NativeLedger(store).snapshot()).data).balances
    expect([balances.get(from.id),balances.get(to.id)]).toEqual([3500,1500])
    await db.remove('transactions',transfer.id)
    await db.remove('accounts',to.id)
    expect((await new NativeLedger(store).snapshot()).data.accounts).toHaveLength(3)
  })
  it('独立存取串行校验，连同目标原子创建和删除',async()=>{
    const first=entry(1000)
    await db.saveGoal(goal,first)
    expect(store.changes.at(-1)?.puts).toHaveLength(2)
    const results=await Promise.allSettled([db.saveEntry(entry(700,'withdraw')),db.saveEntry(entry(700,'withdraw'))])
    expect(results.map(x=>x.status)).toEqual(['fulfilled','rejected'])
    expect(indexData((await db.snapshot()).data).saved.get(goal.id)).toEqual(300)
    await expect(db.remove('entries',first.id)).rejects.toThrow(/取出/)
    await db.remove('goals',goal.id)
    expect(store.changes.at(-1)?.removes).toHaveLength(3)
    const {data}=await new NativeLedger(store).snapshot()
    expect([data.goals.length,data.entries.length,data.transactions.length]).toEqual([0,0,0])
  })
  it('保留手动分类，拒绝同范围预算和错误分类',async()=>{
    const item={...category,...newId(),name:'午饭'}
    const budget={...newId(),categoryId:item.id,amount:5000,month:'2028-02'}
    await db.saveCategory(item)
    await db.saveBudget(budget)
    await expect(db.saveBudget({...budget,...newId()})).rejects.toThrow(/预算/)
    await expect(db.remove('categories',item.id)).rejects.toThrow(/关联/)
    await expect(db.saveCategory({...item,type:'income'})).rejects.toThrow(/类型/)
    expect((await new NativeLedger(store).snapshot()).data.budgets).toEqual([budget])
  })
  it('密码备份、清空、恢复、合并去重和失败回滚',async()=>{
    await db.savePayment(bill)
    await db.saveGoal(goal,entry(2500))
    const saved=await db.snapshot()
    const incoming=await readBackup(parseFile(await createBackup(saved,'testOnly9910')),'testOnly9910')
    await db.reset()
    expect((await db.snapshot()).data.transactions).toEqual([])
    await db.restore(incoming.snap,'replace')
    expect(await db.restore(incoming.snap,'merge')).toBe(0)
    store.fail=true
    await expect(db.reset()).rejects.toThrow()
    expect(await new NativeLedger(store).snapshot()).toEqual(saved)
  })
  it('缺少或损坏的元数据不会触发清空重建',async()=>{
    store.settings=undefined
    await expect(new NativeLedger(store).snapshot()).rejects.toThrow()
    store.revision=0
    await expect(new NativeLedger(store).snapshot()).rejects.toThrow()
    expect(store.changes).toHaveLength(1)
  })
})


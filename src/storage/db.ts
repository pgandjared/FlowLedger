import Dexie, { type Table } from 'dexie'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { NativeLedger, type NativeStore } from './native'
import { byCreated, newest, validateEntries } from '../domain/math'
import { capacity, merged, normalized, validPayment } from '../domain/integrity'
import {
  accountSchema, categorySchema, budgetSchema, goalSchema, entrySchema, transactionSchema,
  type Account, type Category, type Goal, type Payment, type Budget, type Entry,
  type Snapshot, type Settings, type TableName, type Row,
  dataSchema, settingsSchema, defaultSettings, freshData, requireValid, tableNames,
} from '../domain/model'

interface Meta {
  key: 'ledger'
  settings: Settings
  volume: number
}

export class FlowDB extends Dexie {
  accounts!: Table<Account,string>
  categories!: Table<Category,string>
  transactions!: Table<Payment,string>
  goals!: Table<Goal,string>
  entries!: Table<Entry,string>
  budgets!: Table<Budget,string>
  meta!: Table<Meta,string>
  constructor(name = 'FlowLedger') {
    // Request the strongest browser durability tier when supported.
    super(name,{ chromeTransactionDurability:'strict' })
    this.version(1).stores({
      accounts: 'id', categories: 'id, type',
      transactions:'id, date, accountId, categoryId, toId',
      goals:'id', entries:'id, goalId, date', budgets:'id, month, categoryId',
      meta: 'key',
    })
    this.on('populate', async () => {
      const data = freshData()
      await this.accounts.bulkAdd(data.accounts)
      await this.categories.bulkAdd(data.categories)
      await this.meta.add({key:'ledger', volume:0, settings: defaultSettings})
    })
  }
  async snapshot(): Promise<Snapshot> {
    return this.transaction('r', this.tables, async () => {
      const [accounts, categories, transactions, goals, entries, budgets, meta] = await Promise.all([
        this.accounts.toArray(), this.categories.toArray(), this.transactions.toArray(),
        this.goals.toArray(), this.entries.toArray(), this.budgets.toArray(), this.meta.get('ledger'),
      ])
      requireValid(meta, '缺少账本配置，请从备份恢复')
      return {settings: meta.settings, data: {
        accounts: accounts.sort(byCreated), categories: categories.sort(byCreated),
        transactions: transactions.sort(newest), goals: goals.sort((a,b)=>byCreated(b,a)),
        entries: entries.sort(newest), budgets: budgets.sort(byCreated),
      }}
    })
  }

  async setPreference(update: Partial<Settings>) {
    return this.transaction('rw', this.meta, async () => {
      const meta = (await this.meta.get('ledger'))!
      await this.meta.update('ledger',{settings:settingsSchema.parse({...meta.settings,...update})})
    })
  }

  private async adjust(delta: number) {
    if (!delta) return
    const old = (await this.meta.get('ledger'))!
    const next = old.volume + delta
    requireValid(Number.isSafeInteger(next) && next >= 0,'累计金额超出可精确计算范围')
    await this.meta.update('ledger',{volume:next})
  }

  async saveAccount(input: Account) {
    const a = accountSchema.parse(input)
    return this.transaction('rw', this.accounts, this.meta, async () => {
      const all = await this.accounts.toArray()
      requireValid(!all.some(row=>row.id!==a.id && row.name===a.name),'账户名已存在')
      await this.adjust(Math.abs(a.opening)-Math.abs(all.find(row=>row.id===a.id)?.opening ?? 0))
      await this.accounts.put(a)
    })
  }
  async saveCategory(input: Category) {
    const c = categorySchema.parse(input)
    return this.transaction('rw', this.categories, async () => {
      const all = await this.categories.toArray()
      requireValid(!all.some(r=>r.id!==c.id && r.name===c.name && r.type===c.type),'分类名已存在')
      requireValid(!all.some(r=>r.id===c.id && r.type!==c.type),'不能改变分类类型')
      await this.categories.put(c)
    })
  }
  async savePayment(input: Payment) {
    const row = transactionSchema.parse(input)
    return this.transaction('rw', [this.accounts,this.categories,this.transactions,this.meta], async () => {
      const [accounts,categories,prev] = await Promise.all([this.accounts.toArray(), this.categories.toArray(), this.transactions.get(row.id)])
      validPayment(row, new Map(accounts.map(a=>[a.id,a])), new Map(categories.map(c=>[c.id,c])))
      await this.adjust(row.amount - (prev?.amount ?? 0))
      await this.transactions.put(row)
    })
  }
  async saveBudget(input: Budget) {
    const row = budgetSchema.parse(input)
    return this.transaction('rw', [this.budgets,this.categories], async () => {
      if (row.categoryId) requireValid((await this.categories.get(row.categoryId))?.type === 'expense','请选择支出分类')
      const budgets = await this.budgets.where('month').equals(row.month).toArray()
      requireValid(!budgets.some(x=>x.id!==row.id && x.categoryId===row.categoryId),'该月预算已设置，可直接修改')
      await this.budgets.put(row)
    })
  }
  async saveGoal(input: Goal, first?:Entry) {
    const goal = goalSchema.parse(input)
    return this.transaction('rw',[this.goals,this.entries,this.meta],async () => {
      const old = await this.goals.get(goal.id)
      await this.adjust(goal.target - (old?.target ?? 0))
      await this.goals.put(goal)
      if (first) {
        const e = entrySchema.parse(first)
        requireValid(!old && e.goalId===goal.id && e.type==='deposit','初始存款无效')
        await this.adjust(e.amount)
        await this.entries.add(e)
      }
    })
  }
  async saveEntry(input: Entry) {
    const item = entrySchema.parse(input)
    return this.transaction('rw',[this.goals,this.entries,this.meta],async () => {
      requireValid(await this.goals.get(item.goalId),'目标已删除')
      const old = await this.entries.get(item.id)
      requireValid(!old || old.goalId===item.goalId,'存钱目标不匹配')
      const list = await this.entries.where('goalId').equals(item.goalId).toArray()
      validateEntries([...list.filter(x=>x.id!==item.id), item])
      await this.adjust(item.amount - (old?.amount ?? 0))
      await this.entries.put(item)
    })
  }
  async remove(kind: TableName, id: string) {
    return this.transaction('rw', this.tables, async () => {
      if (kind==='accounts') {
        requireValid(await this.accounts.count()>1,'至少要保留一个账户')
        const used = await this.transactions.where('accountId').equals(id).or('toId').equals(id).count()
        requireValid(!used,'有账单使用此账户，请先调整关联账单')
      } else if (kind==='categories') {
        const c = await this.categories.get(id)
        if (!c) return
        requireValid(await this.categories.where('type').equals(c.type).count()>1,'收入和支出各需保留一个分类')
        const used = await this.transactions.where('categoryId').equals(id).count()
          || await this.budgets.where('categoryId').equals(id).count()
        requireValid(!used,'此分类仍有关联账单或预算')
      } else if (kind==='entries') {
        const old = await this.entries.get(id)
        if (!old) return
        const list = await this.entries.where('goalId').equals(old.goalId).toArray()
        validateEntries(list.filter(x=>x.id!==id))
      } else if (kind==='goals') {
        await this.entries.where('goalId').equals(id).delete()
      }
      await this[kind].delete(id)
      const snap = await this.snapshot()
      await this.meta.update('ledger',{ volume:capacity(snap.data) })
    })
  }

  async restore(input: Snapshot, mode: 'merge'|'replace') {
    const clean = normalized(dataSchema.parse(input.data)).data
    const settings = settingsSchema.parse(input.settings)
    return this.transaction('rw', this.tables, async () => {
      const current = await this.snapshot()
      const combined = mode === 'merge' ? merged(current.data,clean) : null
      const data = combined?.data ?? clean
      for (const name of tableNames) {
        const table = this.table<Row<typeof name>,string>(name)
        await table.clear()
        if (data[name].length) await table.bulkAdd(data[name])
      }
      await this.meta.put({key:'ledger',volume:capacity(data), settings: combined ? current.settings : settings})
      return combined?.added
    })
  }
  async reset() {
    await this.restore({data:freshData(), settings:defaultSettings},'replace')
  }
}
export const nativeLedger = Capacitor.getPlatform()==='android'
  ? new NativeLedger(registerPlugin<NativeStore>('LedgerDatabase')) : undefined
export const db = nativeLedger ?? new FlowDB()


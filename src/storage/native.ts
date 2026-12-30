import { byCreated, newest } from '../domain/math'
import { merged, normalized, validateIntegrity } from '../domain/integrity'
import {
  accountSchema, categorySchema, budgetSchema, goalSchema, entrySchema, transactionSchema,
  type Account, type Category, type Goal, type Payment, type Budget, type Entry, type Data,
  type Snapshot, type Settings, type TableName, type Row, UserError,
  dataSchema, settingsSchema, defaultSettings, freshData, requireValid, tableNames,
} from '../domain/model'

type Encoded = [TableName, string, string]
type DeleteKey = [TableName, string]
type FileContent = {revision:number; settings?:string; rows: Encoded[]}
export type Change = {
  revision:number; settings:string; puts:Encoded[]; removes:DeleteKey[]; replace:boolean
}
export interface NativeStore {
  read(): Promise<FileContent>
  commit(change:Change): Promise<void>
}

type Edit = {
  puts?: [TableName,Row<TableName>][]
  removes?: DeleteKey[]
  settings?: Settings
  replace?: Data
  added?: number
}

function order(data: Data): Data {
  // All arrays are detached copies. A failed write must never mutate a rendered snapshot.
  data.accounts.sort(byCreated)
  data.categories.sort(byCreated)
  data.transactions.sort(newest)
  data.entries.sort(newest)
  data.budgets.sort(byCreated)
  data.goals.sort((a,b)=>byCreated(b,a))
  return data
}

function deserialize(file:FileContent):Snapshot {
  const raw:Record<string,unknown[]> = Object.create(null)
  for (const table of tableNames) raw[table]=[]
  for (const [table,id,payload] of file.rows) {
    const item=JSON.parse(payload)
    requireValid(raw[table] && item?.id===id,'本地账本索引异常')
    raw[table].push(item)
  }
  const {data,duplicates}=normalized(dataSchema.parse(raw))
  requireValid(!duplicates,'本地账本索引重复')
  const settings=settingsSchema.parse(JSON.parse(file.settings!))
  return {data:order(data), settings}
}

function applyEdit(previous:Snapshot, edit:Edit):Snapshot {
  const settings=edit.settings ?? previous.settings
  if (edit.replace) return {data:order(edit.replace),settings}
  if (!edit.puts?.length && !edit.removes?.length) return {data:previous.data,settings}
  const data={} as Data
  for (const table of tableNames) {
    const changes=edit.puts?.filter(([key])=>key===table) ?? []
    const deletes=new Set(edit.removes?.filter(([key])=>key===table).map(([,id])=>id))
    const rows: Row<TableName>[] = previous.data[table].filter(x=>!deletes.has(x.id))
    for (const [,row] of changes) {
      const position=rows.findIndex(x=>x.id===row.id)
      if (position<0) rows.push(row)
      else rows[position]=row
    }
    Object.assign(data,{[table]:rows})
  }
  validateIntegrity(data)
  return {data:order(data), settings}
}

/**
 * Keep a read-only view of the last committed SQLite revision. Normal writes
 * send only the changed rows. The full dataset crosses the bridge at startup
 * and on a restore. Serialized edits validate against the latest committed view.
 */
export class NativeLedger {
  private listeners=new Set<()=>void>()
  private current?:Snapshot
  private opening?:Promise<Snapshot>
  private tail:Promise<unknown>=Promise.resolve()
  private revision=0
  constructor(private store: NativeStore) {}

  subscribe=(handler:()=>void)=>{
    this.listeners.add(handler)
    return ()=>{this.listeners.delete(handler)}
  }
  last=()=>this.current
  async snapshot(): Promise<Snapshot> {
    if (this.current) return this.current
    return this.opening ??= this.load()
  }

  private async load() {
    const raw=await this.store.read()
    requireValid(Number.isSafeInteger(raw.revision)&&raw.revision>=0,'账本版本错误')
    this.revision=raw.revision
    if (raw.revision===0) {
      requireValid(!raw.rows.length && raw.settings===undefined,'账本配置异常')
      const initial={data:freshData(),settings:defaultSettings}
      await this.persist(initial,{replace:initial.data})
    } else {
      this.current=deserialize(raw)
    }
    return this.current!
  }

  private async persist(next:Snapshot,edit:Edit) {
    const puts: Encoded[]=[]
    if (edit.replace) {
      for (const name of tableNames)
        for (const row of next.data[name]) puts.push([name,row.id,JSON.stringify(row)])
    } else {
      for (const [kind,row] of edit.puts??[]) puts.push([kind,row.id,JSON.stringify(row)])
    }
    try {
      await this.store.commit({
        revision:this.revision,settings:JSON.stringify(next.settings),
        puts,removes:edit.removes??[],replace:!!edit.replace,
      })
    } catch(error) {
      if ((error as {code?:string})?.code==='STALE') throw new UserError('账本已更新，请关闭并重新打开应用')
      throw new UserError('未能保存，请检查手机可用空间后重试')
    }
    this.current=next
    this.revision++
    this.listeners.forEach(handler=>handler())
  }

  private write(build:(snapshot:Snapshot)=>Edit) {
    const result=this.tail.then(async()=>{
      const previous=await this.snapshot()
      const edit=build(previous)
      const next=applyEdit(previous,edit)
      await this.persist(next,edit)
      return edit.added
    })
    this.tail=result.catch(()=>undefined)
    return result
  }

  async setPreference(update:Partial<Settings>) {
    await this.write(({settings})=>({settings:settingsSchema.parse({...settings,...update})}))
  }
  async saveAccount(input:Account) {
    await this.write(()=>({puts:[['accounts',accountSchema.parse(input)]]}))
  }
  async saveCategory(input:Category) {
    await this.write(({data})=>{
      const category=categorySchema.parse(input)
      requireValid(!data.categories.some(x=>x.id===category.id && x.type!==category.type),'不能改变分类类型')
      return {puts:[['categories',category]]}
    })
  }
  async saveBudget(input:Budget) {
    await this.write(()=>({puts:[['budgets',budgetSchema.parse(input)]]}))
  }
  async savePayment(input:Payment) {
    await this.write(()=>({puts:[['transactions',transactionSchema.parse(input)]]}))
  }
  async saveGoal(input:Goal,first?:Entry) {
    await this.write(({data})=>{
      const row=goalSchema.parse(input)
      const puts:Edit['puts']=[['goals',row]]
      if(first) {
        const deposit=entrySchema.parse(first)
        requireValid(deposit.goalId===row.id && deposit.type==='deposit'
          && !data.goals.some(x=>x.id===row.id) && !data.entries.some(x=>x.id===deposit.id),'初始存款无效')
        puts.push(['entries',deposit])
      }
      return {puts}
    })
  }
  async saveEntry(input:Entry) {
    await this.write(({data})=>{
      const entry=entrySchema.parse(input)
      requireValid(!data.entries.some(x=>x.id===entry.id && x.goalId!==entry.goalId),'存钱目标不匹配')
      return {puts:[['entries',entry]]}
    })
  }
  async remove(kind:TableName,id:string) {
    await this.write(({data})=>{
      const removes:DeleteKey[]=[[kind,id]]
      if (kind==='goals') {
        for (const entry of data.entries) if (entry.goalId===id) removes.push(['entries',entry.id])
      }
      if (kind==='accounts') requireValid(!data.transactions.some(t=>t.accountId===id || (t.type==='transfer' && t.toId===id)),'有账单使用此账户，请先调整关联账单')
      if (kind==='categories') requireValid(!data.transactions.some(t=>t.type!=='transfer' && t.categoryId===id)
        && !data.budgets.some(x=>x.categoryId===id),'此分类仍有关联账单或预算')
      return {removes}
    })
  }
  restore(input:Snapshot,mode:'merge'|'replace') {
    return this.write(previous=>{
      const clean=normalized(dataSchema.parse(input.data)).data
      const settings=settingsSchema.parse(input.settings)
      if(mode==='replace') return {replace:clean,settings}
      const result=merged(previous.data,clean)
      return {replace:result.data,added:result.added}
    })
  }
  async reset() {
    await this.write(()=>({replace:freshData(),settings:defaultSettings}))
  }
}


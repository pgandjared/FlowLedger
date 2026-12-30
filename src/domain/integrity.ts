import { groupBy, validateEntries } from './math'
import { type Data, type Payment, type TableName, requireValid, tableNames, freshData } from './model'

// All record fields are scalar. IndexedDB and the validated JSON need not have the same property order.
function sameRow(a:object,b:object) {
  return JSON.stringify(a,Object.keys(a).sort())===JSON.stringify(b,Object.keys(b).sort())
}

export function isPristine(data:Data) {
  const fresh=freshData()
  return tableNames.every(k=>{
    if (data[k].length!==fresh[k].length) return false
    const originals=new Map<string,object>(fresh[k].map(row=>[row.id,row]))
    return data[k].every(row=>originals.has(row.id)&&sameRow(row,originals.get(row.id)!))
  })
}

export const capacity = (data: Data) => {
  let sum = 0
  for (const a of data.accounts) sum += Math.abs(a.opening)
  for (const x of data.transactions) sum += x.amount
  for (const x of data.entries) sum += x.amount
  for (const g of data.goals) sum += g.target
  requireValid(Number.isSafeInteger(sum), '累计金额超出可精确计算范围')
  return sum
}

export function validPayment(t: Payment, accounts: Map<string,unknown>, categories: Map<string, {type:string}>) {
  requireValid(accounts.has(t.accountId), '找不到流水对应的账户')
  if (t.type === 'transfer') {
    requireValid(accounts.has(t.toId), '找不到转入账户')
    requireValid(t.accountId !== t.toId, '转出和转入账户需要不同')
  } else {
    requireValid(categories.get(t.categoryId)?.type === t.type, '找不到流水对应的分类')
  }
}
export const budgetKey = (b: Data['budgets'][number]) => b.month + '/' + (b.categoryId ?? 'total')

export function validateIntegrity(data: Data) {
  const accounts = new Map(data.accounts.map(a=>[a.id,a]))
  const categories = new Map(data.categories.map(c=>[c.id,c]))
  const goals = new Set(data.goals.map(g=>g.id))
  requireValid(accounts.size > 0, '至少保留一个账户')
  for (const t of ['expense','income']) requireValid(data.categories.some(c=>c.type===t), '收入和支出各需保留一个分类')
  requireValid(new Set(data.accounts.map(a=>a.name)).size === accounts.size, '有同名账户，请调整名称或选择完整恢复')
  requireValid(new Set(data.categories.map(c=>c.type+'/'+c.name)).size === categories.size, '有同名分类，请调整名称或选择完整恢复')
  requireValid(new Set(data.budgets.map(budgetKey)).size === data.budgets.length, '同月有重复预算')
  for (const t of data.transactions) validPayment(t, accounts, categories)
  for (const b of data.budgets) requireValid(!b.categoryId || categories.get(b.categoryId)?.type === 'expense', '预算对应的支出分类不存在')
  for (const [goalId, entries] of groupBy(data.entries, e=>e.goalId)) {
    requireValid(goals.has(goalId), '存取记录关联的目标不存在')
    validateEntries(entries)
  }
  capacity(data)
}

function unique<T extends {id:string}>(rows:T[]) {
  const all = new Map<string,T>()
  for (const row of rows) {
    const earlier = all.get(row.id)
    requireValid(!earlier || sameRow(earlier,row), '备份中有内容冲突的重复 ID')
    all.set(row.id, row)
  }
  return [...all.values()]
}
export function normalized(data: Data) {
  const result = {} as Data
  let duplicates = 0
  for (const name of tableNames) {
    const rows = unique<{id:string}>(data[name])
    Object.assign(result, { [name]: rows })
    duplicates += data[name].length - rows.length
  }
  validateIntegrity(result)
  return {data:result, duplicates}
}

/** Merging is append-only: no replacement by matching UUID or monthly budget scope. */
export function merged(current: Data, incoming: Data) {
  const result = {} as Data
  let added = 0, skipped = 0, conflicts = 0
  const monthly = new Map(current.budgets.map(x=>[budgetKey(x),x]))
  const append = (name:TableName) => {
    const prior = new Map<string,{id:string}>(current[name].map(x=>[x.id,x]))
    const newRows = incoming[name].filter(row=>{
      const prev = prior.get(row.id) ?? (name === 'budgets' ? monthly.get(budgetKey(row as Data['budgets'][number])) : undefined)
      if (!prev) { added++; return true }
      skipped++
      if (!sameRow(prev,row)) conflicts++
      return false
    })
    Object.assign(result, {[name]:[...current[name],...newRows]})
  }
  for (const name of tableNames) append(name)
  validateIntegrity(result)
  return {data:result, added, skipped, conflicts}
}


import dayjs from 'dayjs'
import type { Account, Budget, Data, Entry, Goal, Payment } from './model'
import { requireValid } from './model'

export const localDate = () => dayjs().format('YYYY-MM-DD')
export const localMonth = () => localDate().slice(0,7)
export const byCreated = (a: {createdAt:number}, b: {createdAt:number}) => a.createdAt - b.createdAt
export const newest = <T extends {date: string; createdAt: number}>(a:T,b:T) =>
  b.date.localeCompare(a.date) || byCreated(b,a)
export function percent(value: number, total: number) {
  if (!total || value <= 0) return 0
  return value >= total ? 100 : Math.min(99.9, Math.floor(value * 1000 / total) / 10)
}

/** Allocate the last tenths by remainder so the displayed category shares add up to 100%. */
export function categoryShares(amounts:number[]) {
  const total=amounts.reduce((n,x)=>n+BigInt(x),0n)
  if(!total)return amounts.map(()=>0)
  const scaled=amounts.map(n=>BigInt(n)*1000n)
  const tenths=scaled.map(v=>Number(v/total))
  const remaining=1000-tenths.reduce((a,b)=>a+b,0)
  const order=scaled.map((v,i)=>({i,r:v%total})).sort((a,b)=>a.r===b.r?a.i-b.i:a.r>b.r?-1:1)
  for(let j=0;j<remaining;j++)tenths[order[j].i]++
  return tenths.map(n=>n/10)
}
export function calculateBalances(accounts: Account[], items: Payment[]) {
  const result = new Map(accounts.map(a => [a.id, a.opening]))
  function add(id: string, value: number) {
    const updated = (result.get(id) ?? 0) + value
    requireValid(Number.isSafeInteger(updated), '账户金额超出安全范围')
    result.set(id, updated)
  }
  for (const item of items) {
    add(item.accountId, item.type === 'income' ? item.amount : -item.amount)
    if (item.type === 'transfer') add(item.toId, item.amount)
  }
  return result
}
export function summarize(items: Payment[]) {
  let expense = 0, income = 0
  const category = new Map<string,number>()
  for (const item of items) {
    if (item.type === 'transfer') continue
    if (item.type === 'income') income += item.amount
    else expense += item.amount
    category.set(item.categoryId, (category.get(item.categoryId) || 0) + item.amount)
  }
  return { income, expense, net: income - expense, category }
}
export function budgetState(budget: Budget, stats: ReturnType<typeof summarize>) {
  const used = budget.categoryId ? stats.category.get(budget.categoryId) ?? 0 : stats.expense
  const left = budget.amount - used
  const ratio = used / budget.amount
  return {used, left, ratio, percent: Math.floor(used * 1000 / budget.amount) / 10,
    status: left < 0 ? 'over' : left === 0 ? 'full' : ratio >= .8 ? 'near' : 'ok'}
}
export const sumEntries = (items: Entry[]) => items.reduce((sum,x) => sum + (x.type === 'deposit' ? x.amount : -x.amount),0)

/** A backdated edit may not leave a past day's closing balance below zero. */
export function validateEntries(items: Entry[]) {
  const days = new Map<string,number>()
  for (const row of items) {
    days.set(row.date, (days.get(row.date) ?? 0) + (row.type === 'deposit' ? row.amount : -row.amount))
  }
  let balance = 0
  for (const day of [...days.keys()].sort()) {
    balance += days.get(day)!
    requireValid(Number.isSafeInteger(balance), '已存金额超出安全范围')
    requireValid(balance >= 0, '取出不能超过当时的已存金额，请检查流水日期及金额')
  }
}

export function savingPlan(goal: Goal, saved: number, today: string) {
  const remaining = Math.max(goal.target - saved,0)
  const percentDone = percent(saved, goal.target)
  const date = goal.deadline
  const status = remaining <= 0 ? 'done' : !date ? 'open' : date < today ? 'late' : 'active'
  const result = {saved, remaining, percent: percentDone, status, days:0, months:0, daily:0, monthly:0}
  if (status !== 'active' || !date) return result
  const end = dayjs(date)
  const start = dayjs(today)
  // Include today and the deadline, and count every calendar month with at least one available day.
  const days = end.diff(start, 'day') + 1
  const months = (end.year() - start.year()) * 12 + end.month() - start.month() + 1
  return {...result, days, months, daily:Math.ceil(remaining/days), monthly:Math.ceil(remaining/months)}
}

export function groupBy<T>(items: T[], key: (item:T)=>string) {
  const map = new Map<string,T[]>()
  for (const row of items) {
    const k = key(row)
    const group = map.get(k)
    if (group) group.push(row)
    else map.set(k,[row])
  }
  return map
}
export function indexData(data: Data) {
  const accounts = new Map(data.accounts.map(a => [a.id,a]))
  const categories = new Map(data.categories.map(a => [a.id,a]))
  const balances = calculateBalances(data.accounts, data.transactions)
  const assets = [...balances.values()].reduce((n,x)=>n+x,0)
  const entries = groupBy(data.entries, x=>x.goalId)
  const saved = new Map(data.goals.map(g=>[g.id, sumEntries(entries.get(g.id) ?? [])]))
  const months = groupBy(data.transactions, t=>t.date.slice(0,7))
  return {accounts, categories, balances, assets, entries, saved, months}
}

export function dayLabel(date: string, today: string) {
  if (date === today) return '今天'
  if (date === dayjs(today).subtract(1,'day').format('YYYY-MM-DD')) return '昨天'
  return dayjs(date).format('M月D日')
}
export const weekDay = (date:string) => '周'+'日一二三四五六'[dayjs(date).day()]


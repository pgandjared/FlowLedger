import { z } from 'zod'

export const MAX_CENTS = 99_999_999_999
export const colors = ['iris', 'mint', 'blue', 'rose', 'amber', 'peach', 'sky', 'lilac', 'lime'] as const
export const icons = [
  'meal','car','bag','home','coffee','popcorn','fruit','health','phone','book','gift','plane',
  'tshirt','paw','game','music','train','taxi','bike','fuel','fitness','flower','beauty','kids',
  'wallet','salary','bonus','invest','refund','coins','bank','card','chat','alipay','cash','transfer',
  'camera','laptop','watch','headphones','tent','ring','flag','pig','island','rocket','heart','star',
  'shield','sun','mountain','sofa','cake','film','parcel','more',
] as const

const id = z.uuid()
const date = z.iso.date().refine(v => v >= '1900-01-01' && v <= '9999-12-31')
const amount = z.int().positive().max(MAX_CENTS)
const name = z.string().trim().min(1).max(30)
const note = z.string().max(250)
const entity = { id, createdAt: z.int().min(0).max(8640000000000000) }
const labelled = { ...entity, name, icon: z.enum(icons), color: z.enum(colors) }
const direction = z.enum(['expense', 'income'])
export const accountSchema = z.strictObject({ ...labelled, opening: z.int().min(-MAX_CENTS).max(MAX_CENTS) })
export const categorySchema = z.strictObject({ ...labelled, type: direction })
const payment = { ...entity, accountId: id, amount, date, note }
export const transactionSchema = z.discriminatedUnion('type', [
  z.strictObject({ ...payment, type: z.literal('expense'), categoryId: id }),
  z.strictObject({ ...payment, type: z.literal('income'), categoryId: id }),
  z.strictObject({ ...payment, type: z.literal('transfer'), toId: id }),
])
export const budgetSchema = z.strictObject({
  ...entity, month: z.string().regex(/^(?:19\d\d|[2-9]\d\d\d)-(?:0[1-9]|1[0-2])$/),
  categoryId: id.nullable(), amount,
})
export const goalSchema = z.strictObject({ ...labelled, target: amount, deadline: date.nullable(), note })
export const entrySchema = z.strictObject({
  ...entity, goalId: id, type: z.enum(['deposit','withdraw']), amount, date, note,
})
export const settingsSchema = z.strictObject({
  theme: z.enum(['dark','light']), hidden: z.boolean(), reduced: z.boolean(),
})
export const dataSchema = z.strictObject({
  accounts: z.array(accountSchema), categories: z.array(categorySchema),
  transactions: z.array(transactionSchema), budgets: z.array(budgetSchema),
  goals: z.array(goalSchema), entries: z.array(entrySchema),
})

export type ColorKey = (typeof colors)[number]
export type IconKey = (typeof icons)[number]
export type Account = z.infer<typeof accountSchema>
export type Category = z.infer<typeof categorySchema>
export type Payment = z.infer<typeof transactionSchema>
export type Budget = z.infer<typeof budgetSchema>
export type Goal = z.infer<typeof goalSchema>
export type Entry = z.infer<typeof entrySchema>
export type Settings = z.infer<typeof settingsSchema>
export type Data = z.infer<typeof dataSchema>
export type TableName = keyof Data
export type Row<K extends TableName> = Data[K][number]
export type Snapshot = { data: Data, settings: Settings }
export const tableNames = ['accounts', 'categories', 'transactions', 'budgets', 'goals', 'entries'] as const
export const defaultSettings: Settings = { theme: 'dark', hidden: false, reduced: false }
export const newId = () => ({id: crypto.randomUUID(), createdAt: Date.now()})
export const identity = (row?: {id: string; createdAt: number}) => row ? { id: row.id, createdAt: row.createdAt } : newId()
const seedId = (n: number) => 'f10a1000-30f0-4000-8000-' + String(n).padStart(12, '0')
type Starter = [name: string, icon: IconKey, color: ColorKey]
const starterAccounts: Starter[] = [
  ['微信钱包','chat','mint'], ['支付宝','alipay','blue'], ['银行卡','card','iris'], ['现金','cash','amber'],
]
const expenses: Starter[] = [
  ['餐饮','meal','peach'], ['交通','car','blue'], ['购物','bag','rose'], ['居家','home','iris'],
  ['娱乐','popcorn','lilac'], ['饮品','coffee','amber'], ['日用','parcel','mint'], ['医疗','health','rose'],
  ['通讯','phone','sky'], ['学习','book','iris'], ['人情','gift','peach'], ['旅行','plane','mint'],
  ['运动','fitness','lime'], ['宠物','paw','amber'], ['服饰','tshirt','lilac'], ['其他','more','blue'],
]
const incomes: Starter[] = [
  ['工资','salary','mint'], ['奖金','bonus','amber'], ['兼职','coins','blue'], ['理财','invest','iris'],
  ['红包','gift','rose'], ['退款','refund','sky'], ['其他','more','lilac'],
]
export function freshData(): Data {
  const groups = (list: Starter[], type: Category['type'], offset: number) =>
    list.map(([name,icon,color], i) => ({name, icon, color, type, id:seedId(offset+i), createdAt:offset+i}))
  return {
    accounts: starterAccounts.map(([name, icon, color], i) => ({name, icon, color, opening:0, id:seedId(1+i), createdAt:i+1})),
    categories: [...groups(expenses, 'expense', 100), ...groups(incomes, 'income', 200)],
    transactions: [], budgets: [], goals: [], entries: [],
  }
}

export class UserError extends Error {}
export function requireValid(test: unknown, message: string): asserts test {
  if (!test) throw new UserError(message)
}
export const humanError = (e: unknown) => e instanceof UserError ? e.message
  : e instanceof z.ZodError ? '请检查金额、名称和日期格式' : '操作失败，请检查设备空间后重试'


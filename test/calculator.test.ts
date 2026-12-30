import { describe, expect, it } from 'vitest'
import { calculateCents, calculationKey, enterKey, hasOperation, type Calculation } from '../src/domain/calculator'
import { cents, editValue } from '../src/domain/money'
import { MAX_CENTS } from '../src/domain/model'

const type=(keys:string[])=>keys.reduce<Calculation>((state,key)=>enterKey(state,key),{text:'',settled:false})
describe('金额计算器',()=>{
  it.each<[string,number]>([
    ['12.5+8.9×2',3030],['8-2×3+6÷2',500],['100÷10÷2',500],
    ['9-5-2',200],['3÷2×4',600],['1÷3×3',100],['0.1+0.2',30],
    ['2.675',268],['1.005',101],['0.004999',0],['0.005',1],
    ['0.01÷2',1],['1÷8',13],['0-1÷8',-13],['-1.25×4+6',100],
    ['4+2×',600],['12.÷',1200],['99.9-',9990],['7/2*4',1400],
    ['999999999.99',MAX_CENTS],['999999999.99×999999999÷999999999',MAX_CENTS],
    ['999999999÷0.000001×0.000001',99999999900],
  ])('%s 仅在得出最终分值时四舍五入',(expr,expected)=>{
    expect(calculateCents(expr)).toBe(expected)
    expect(cents(editValue(expected),true,true)).toBe(expected)
  })
  it.each(['8÷0','1÷0.','0÷0.00+1','1+2÷0×','1/0'])('除零报错 %s',expr=>{
    expect(()=>calculateCents(expr)).toThrow('除数不能为 0')
  })
  it.each(['1e2','1,000','5..1','1++1','2×-3','2÷÷','1;alert(2)','Infinity','NaN','()','', '9'.repeat(500),'1.1234567','0xFF','1 2'])('拒绝无效表达式 %s',expr=>{
    expect(()=>calculateCents(expr)).toThrow()
  })
  it('连续运算符会替换，等号后可继续运算也可输入新金额',()=>{
    const stage=type([...'12.5+×÷+8.9*2'])
    expect(stage.text).toBe('12.5+8.9×2')
    expect(hasOperation(stage.text)).toBe(true)
    const done=enterKey(stage,'=')
    expect(done).toEqual({text:'30.30',settled:true})
    expect(hasOperation(done.text)).toBe(false)
    expect(enterKey(done,'+').text).toBe('30.30+')
    expect(enterKey(done,'6').text).toBe('6')
    expect(enterKey(done,'back').text).toBe('30.3')
    expect(enterKey(done,'clear').text).toBe('')
  })
  it('首位与小数点、双零、负数和退格',()=>{
    expect(type(['00','00','.','.', '5','×','.','2','=']).text).toBe('0.10')
    expect(type(['+','÷','×','1','00','+','3','back','×','2','=']).text).toBe('200')
    expect(type(['1','-','4','=','×','2','=']).text).toBe('-6')
    expect(type(['1','-','4','=','back']).text).toBe('')
    expect(type(['1','+','2','÷','=']).text).toBe('3')
    expect(calculationKey('12','abc')).toBe('12')
  })
  it('限制输入及最终金额，允许中间乘积超过单笔上限',()=>{
    expect(()=>calculationKey('999999999','0')).toThrow()
    expect(()=>calculationKey('1+'.repeat(60),'1')).toThrow()
    expect(()=>calculateCents('999999999.99+0.005')).toThrow(/上限/)
    expect(()=>calculateCents('999999999.99×100')).toThrow(/上限/)
    expect(calculateCents('999999999.99+0.0049')).toBe(MAX_CENTS)
  })
})


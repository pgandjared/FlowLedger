import { useState } from 'react'
import { Plus, PencilLine, ChevronRight, Wallet, ArrowLeftRight, Check } from 'lucide-react'
import { type Category, type IconKey, type ColorKey, identity, requireValid } from '../domain/model'
import { cents, editValue } from '../domain/money'
import { db } from '../storage/db'
import { useLedger, open, close, confirmDelete, useAction, toast } from '../ui/state'
import { Badge, IconPicker } from '../ui/icons'
import {
  Amount, Button, DeleteButton, MoneyField, IconButton, PanelTitle, PrivacyButton, Field, Segments,
} from '../ui/common'

export function Accounts(){
  const {data,view}=useLedger()
  return <>
    <PanelTitle title="我的账户" right={<IconButton icon={Plus} label="新增账户" onClick={()=>open({kind:'accountEdit'})}/>}/>
    <div className="panel-scroll">
      <div className="card account-total">
        <span className="flex items-center gap-2"><Wallet size={17}/>总资产（元）<PrivacyButton/></span>
        <Amount value={view.assets} symbol={false} roll/>
        <button type="button" onClick={()=>open({kind:'payment',type:'transfer'})}><ArrowLeftRight size={15}/>转账</button>
      </div>
      <div className="account-list">
        {data.accounts.map(a=><div className="account card" key={a.id}>
          <button type="button" className="account-main" onClick={()=>open({kind:'history',accountId:a.id,period:'all'})}>
            <Badge {...a} large/><span className="record-info"><b className="truncate">{a.name}</b><small>期初 <Amount value={a.opening}/></small></span>
            <span className="account-current"><Amount value={view.balances.get(a.id)??0}/><ChevronRight size={15}/></span>
          </button>
          <div className="account-buttons">
            <button type="button" onClick={()=>open({kind:'payment',type:'transfer',accountId:a.id})}><ArrowLeftRight size={14}/>转出</button>
            <button type="button" onClick={()=>open({kind:'accountEdit',id:a.id})}><PencilLine size={14}/>编辑</button>
          </div>
        </div>)}
      </div>
      <p className="help text-center">点击账户查看流水。转账只在账户间移动资金。</p>
    </div>
  </>
}

export function Categories({type='expense'}:{type?:Category['type']}) {
  const {data}=useLedger()
  const [picked,setPicked]=useState(type)
  const add=()=>open({kind:'categoryEdit',type:picked})
  return <>
    <PanelTitle title="分类管理" right={<IconButton icon={Plus} label="新增分类" onClick={add}/>}/>
    <div className="panel-scroll">
      <Segments label="分类类型" value={picked} onChange={setPicked} options={[['expense','支出'],['income','收入']]}/>
      <div className="card grouped categories-list">
        {data.categories.filter(c=>c.type===picked).map(c=><button type="button" className="manage-row" key={c.id}
          onClick={()=>open({kind:'categoryEdit',type:picked,id:c.id})}><Badge {...c}/><b className="truncate">{c.name}</b><ChevronRight size={17}/></button>)}
      </div>
      <Button className="wide secondary" onClick={add}><Plus size={17}/>添加{picked==='income'?'收入':'支出'}分类</Button>
    </div>
  </>
}

export function LabelEditor({type,id}:{type:'account'|Category['type'];id?:string}) {
  const {data}=useLedger()
  const account=type==='account'
  const oldAccount=data.accounts.find(x=>x.id===id)
  const old=account?oldAccount:data.categories.find(x=>x.id===id)
  const [name,setName]=useState(old?.name??'')
  const [value,setValue]=useState(oldAccount?editValue(oldAccount.opening):'')
  const [icon,setIcon]=useState<IconKey>(old?.icon??(account?'card':type==='income'?'salary':'meal'))
  const [color,setColor]=useState<ColorKey>(old?.color??(type==='income'?'mint':'iris'))
  const {busy,perform}=useAction()
  const item=account?'账户':type==='income'?'收入分类':'支出分类'
  const save=()=>perform(async()=>{
    requireValid(name.trim(),'请填写名称')
    const row={...identity(old),name:name.trim(),icon,color}
    if (type==='account') await db.saveAccount({...row,opening:cents(value||'0',true,true)})
    else await db.saveCategory({...row,type})
    close()
    toast(item+(old?'已更新':'已添加'))
  })
  return <>
    <PanelTitle title={(old?'编辑':'新增')+item} right={old&&<DeleteButton label={'删除'+item} onClick={()=>confirmDelete(account?'accounts':'categories',old.id,'删除'+item+'？',
      account?'该账户的期初余额将从总资产中移除。有关联流水时不可删除。':'有关联账单或预算的分类不能删除。')}/>}/>
    <div className="panel-scroll form-page">
      <div className="card fields">
        <div className="label-input"><Badge icon={icon} color={color} large/>
          <input className="control" aria-label={item+'名称'} placeholder={item+'名称'} maxLength={30} value={name} onChange={e=>setName(e.target.value)}/></div>
        {account&&<Field label="期初余额（元）"><MoneyField signed label="期初余额" value={value} onChange={setValue}/></Field>}
        {account&&<p className="help">填写开始记账前的余额，负数表示欠款。修改期初余额会同步调整当前余额。</p>}
      </div>
      <div className="card appearance"><h3>图标与颜色</h3><IconPicker icon={icon} color={color} onIcon={setIcon} onColor={setColor}/></div>
    </div>
    <div className="sticky-actions"><Button className="primary" disabled={busy} onClick={save}><Check size={17}/>保存</Button></div>
  </>
}


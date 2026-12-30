import { useMemo, useState } from 'react'
import {
  Trash2, ShieldCheck, FileJson, FileSpreadsheet, FileInput, LockKeyhole, Download, Upload, Eye, EyeOff,
  CircleAlert, Check, FolderOpen,
} from 'lucide-react'
import dayjs from 'dayjs'
import { type Data, requireValid, humanError } from '../domain/model'
import { localMonth } from '../domain/math'
import { isPristine, merged } from '../domain/integrity'
import { db } from '../storage/db'
import { createBackup, readBackup, csv, parseFile, isLocked } from '../storage/backup'
import { openDocument, saveDocument } from '../storage/documents'
import { Button, PanelTitle, Segments, Switch, IconButton, Field } from '../ui/common'
import { useLedger, open, close, useAction, toast, navigate, setMonth } from '../ui/state'
import { SettingRow } from './Me'

const filename=()=> 'FlowLedger-'+dayjs().format('YYYYMMDD-HHmmss')
function Counts({data}:{data:Data}) {
  return <div className="counts">
    {([['账单',data.transactions.length],['账户',data.accounts.length],['分类',data.categories.length],
      ['目标',data.goals.length],['存取记录',data.entries.length],['预算',data.budgets.length]] as const).map(([name,n])=>
        <div key={name}><strong>{n}</strong><span>{name}</span></div>)}
  </div>
}

export function Backup() {
  const {data}=useLedger()
  const exportCSV=()=>open({kind:'confirm',title:'导出全部账单？', label:'导出 CSV',
    message:'CSV 是明文文件，含实际收支金额、转账账户和备注。独立存钱流水仅包含在完整 JSON 备份中。',
    onConfirm:async()=>{
      if(await saveDocument(filename()+'.csv',csv((await db.snapshot()).data)))toast('CSV 已导出')
      close()
    }})
  return <>
    <PanelTitle title="备份与迁移"/>
    <div className="panel-scroll">
      <div className="card backup-info"><h3><ShieldCheck size={18}/>本机数据</h3><Counts data={data}/></div>
      <h3 className="setting-title">完整备份</h3>
      <div className="card grouped">
        <SettingRow icon={FileJson} label="导出 JSON 备份" detail="全部账本数据与偏好设置，可加密码" onClick={()=>open({kind:'export'})}/>
        <SettingRow icon={FileInput} color="mint" label="导入与恢复" detail="先预览，再选择合并或完整恢复" onClick={()=>open({kind:'import'})}/>
      </div>
      <h3 className="setting-title">表格导出</h3>
      <div className="card grouped">
        <SettingRow icon={FileSpreadsheet} color="lime" label="导出 CSV 账单" detail="供 Excel 或 WPS 查看，不可用于恢复" onClick={exportCSV}/>
      </div>
      <p className="help mt-4">请将 JSON 保存到应用外的目录，再复制到安全位置。换机后在新设备上选择「导入与恢复」。</p>
      <div className="card grouped mt-6">
        <SettingRow icon={Trash2} color="rose" label="清空本机数据" onClick={()=>open({kind:'clear'})} danger/>
      </div>
    </div>
  </>
}

function Password({password,setPassword,label,auto='new-password'}:{
  password:string;setPassword:(value:string)=>void;label:string;auto?:string
}) {
  const [show,setShow]=useState(false)
  return <div className="password-input">
    <LockKeyhole size={16}/>
    <input type={show?'text':'password'} aria-label={label} placeholder={label} value={password} maxLength={128} autoComplete={auto} onChange={e=>setPassword(e.target.value)}/>
    <IconButton icon={show?EyeOff:Eye} size={17} label={show?'隐藏密码':'显示密码'} onClick={()=>setShow(!show)}/>
  </div>
}

export function ExportBackup() {
  const [encrypt,lock]=useState(true)
  const [password,change]=useState('')
  const [again,repeat]=useState('')
  const {busy,perform}=useAction()
  const submit=()=>perform(async()=>{
    if(encrypt) {
      requireValid(password.trim().length>=8,'密码至少需要 8 位')
      requireValid(password===again,'两次输入的密码不一致')
    }
    const text=await createBackup(await db.snapshot(),encrypt?password:undefined)
    if(await saveDocument(filename()+(encrypt?'-locked':'')+'.json',text)) {
      change('');repeat('');close()
      toast(encrypt?'加密备份已导出':'JSON 备份已导出')
    }
  })
  return <>
    <PanelTitle title="导出 JSON 备份" sheet/>
    <div className="sheet-body fields">
      <div className="row-between"><b>密码加密</b><Switch label="密码加密" checked={encrypt} onClick={()=>lock(!encrypt)}/></div>
      {encrypt?<>
        <Password label="设置备份密码（至少 8 位）" password={password} setPassword={change}/>
        <Password label="再次输入密码" password={again} setPassword={repeat}/>
        <p className="help">密码仅用于本次文件加密，不在应用中保存。请单独保管密码，忘记后无法恢复该文件。</p>
      </>:<p className="notice-box">未加密的 JSON 包含全部实际金额和备注，请仅存放在可信位置。</p>}
      <Button className="primary wide" disabled={busy} onClick={submit}><Download size={18}/>{busy?'正在准备…':'选择保存位置'}</Button>
    </div>
  </>
}

type Checked=Awaited<ReturnType<typeof readBackup>>
export function ImportBackup() {
  const {data}=useLedger()
  const [locked,encrypted]=useState<unknown>(null)
  const [password,change]=useState('')
  const [preview,setPreview]=useState<Checked>()
  const [mode,setMode]=useState<'merge'|'replace'>(()=>isPristine(data)?'replace':'merge')
  const {busy,perform}=useAction()
  const status=useMemo(()=>{
    if(!preview) return null
    try {
      const {added,skipped,conflicts}=merged(data,preview.snap.data)
      return {added,skipped,conflicts,error:''}
    }catch(e){return {added:0,skipped:0,conflicts:0,error:humanError(e)}}
  },[data,preview])
  const choose=()=>perform(async()=>{
    const text=await openDocument()
    if(text===null)return
    encrypted(null);change('');setPreview(undefined)
    const raw=parseFile(text)
    if(isLocked(raw)) encrypted(raw)
    else setPreview(await readBackup(raw))
  })
  const unlock=()=>perform(async()=>{
    const checked=await readBackup(locked,password)
    encrypted(null);change('');setPreview(checked)
  })
  const confirm=()=>{
    if(!preview)return
    open({kind:'confirm',title:mode==='merge'?'合并到本机？':'替换本机全部数据？',
      message:mode==='merge'?'已有的相同 ID 和同月同类预算会保留本机版本。':'当前账单、账户、预算、存钱记录与偏好设置都会被覆盖。建议先导出本机备份。',
      label:mode==='merge'?'确认合并':'确认替换',danger:mode==='replace',onConfirm:async()=>{
        const n=await db.restore(preview.snap,mode)
        setMonth(localMonth())
        navigate('home')
        toast(n===undefined?'完整恢复成功':'合并完成，新增 '+n+' 条')
      }})
  }
  return <>
    <PanelTitle title="导入与恢复"/>
    <div className="panel-scroll form-page">
      <div className="card import-select">
        <FileJson size={28}/>
        <h3>{preview?'备份已校验':locked?'发现加密备份':'选择 JSON 备份'}</h3>
        <p className="help">{preview?'导出时间 '+dayjs(preview.exportedAt).format('YYYY-MM-DD HH:mm'):locked?'请输入导出时设置的密码':'文件将在本机读取。预览和校验不会修改数据。'}</p>
        <Button className="secondary" disabled={busy} onClick={choose}><FolderOpen size={17}/>{preview||locked?'重新选择':'选择文件'}</Button>
      </div>
      {!!locked&&<div className="card fields">
        <Password label="备份密码" auto="off" password={password} setPassword={change}/>
        <Button className="primary" disabled={busy} onClick={unlock}><LockKeyhole size={16}/>{busy?'正在解密…':'解密并预览'}</Button>
      </div>}
      {preview&&status&&<>
        <div className="card backup-info"><h3><Check size={17}/>备份内容</h3><Counts data={preview.snap.data}/>
          {!!preview.duplicates&&<p className="help">已去除文件内 {preview.duplicates} 条重复记录</p>}
        </div>
        <Segments label="恢复方式" value={mode} onChange={setMode} options={[['merge','合并去重'],['replace','完整恢复']]}/>
        {mode==='merge'?<p className={status.error?'notice-box':'help'}>{status.error||('将新增 '+status.added+' 条，跳过 '+status.skipped+' 条已有数据。其中 '+status.conflicts+' 条有差异，保留本机版本和本机偏好。合并不会应用删除操作。')}</p>
        :<p className="notice-box">将用备份完整替换本机数据及偏好，适合换机恢复。建议操作前先导出当前账本。</p>}
        <Button className="primary wide" onClick={confirm} disabled={busy||mode==='merge'&&!!status.error}><Upload size={17}/>{mode==='merge'?'合并数据':'完整恢复'}</Button>
      </>}
    </div>
  </>
}

export function ClearData() {
  const [value,setValue]=useState('')
  const submit=()=>open({kind:'confirm',title:'最后确认清空？',message:'本机账本和全部偏好将恢复初始状态，未备份的数据无法找回。',
    label:'永久清空',danger:true,onConfirm:async()=>{
      await db.reset()
      setMonth(localMonth())
      navigate('home')
      toast('已清空本机数据')
    }})
  return <>
    <PanelTitle sheet title="清空本机数据"/>
    <div className="sheet-body fields">
      <p className="help">此操作会移除全部本地记录和个性化设置，已导出的文件不受影响。</p>
      <Field label="输入「清空」继续"><input className="control" placeholder="清空" value={value} onChange={e=>setValue(e.target.value)}/></Field>
      <Button className="destructive wide" disabled={value!=='清空'} onClick={submit}>继续清空</Button>
    </div>
  </>
}
export function Confirm({title,message,onConfirm,label,danger}:{
  title:string;message:string;onConfirm:()=>Promise<void>;label:string;danger?:boolean
}) {
  const {busy,perform}=useAction()
  const act=()=>perform(async()=>{
    try {await onConfirm()} catch(e) {close();throw e}
  })
  return <div className="confirm-inner">
    {danger?<CircleAlert className="danger" size={29}/>:<ShieldCheck className="positive" size={29}/>}
    <h2>{title}</h2><p>{message}</p>
    <div className="flex gap-3">
      <Button className="secondary" disabled={busy} onClick={()=>close()}>取消</Button>
      <Button className={danger?'destructive':'primary'} onClick={act} disabled={busy}>{busy?'处理中…':label}</Button>
    </div>
  </div>
}


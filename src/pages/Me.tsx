import type { ReactNode } from 'react'
import {
  CircleGauge, Wallet, Shapes, DatabaseBackup, ChevronRight, EyeOff, Sun, Moon, Info,
  Droplets, ShieldCheck, WandSparkles, type LucideIcon, FolderLock,
} from 'lucide-react'
import { type ColorKey } from '../domain/model'
import { open, preference, useLedger } from '../ui/state'
import { useFinish, useMaterial } from '../ui/material'
import { PanelTitle, Switch, Segments, Title } from '../ui/common'

export function SettingRow({icon:Icon,color='iris',label,detail,action,onClick,danger=false}:{
  icon:LucideIcon;color?:ColorKey;label:string;detail?:string;action?:ReactNode;onClick?:()=>void;danger?:boolean
}) {
  const content=<>
    <span className={'setting-icon tint-'+color}><Icon size={19}/></span>
    <span className={'setting-name '+(danger?'danger':'')}><b>{label}</b>{detail&&<small>{detail}</small>}</span>
    {action??<ChevronRight size={17}/>}
  </>
  return onClick ? <button type="button" className="setting-row" onClick={onClick}>{content}</button>
    : <div className="setting-row">{content}</div>
}
export function Me() {
  const {data,settings,reduced}=useLedger()
  const {mode,select}=useFinish()
  const rendering=useMaterial(reduced)
  return <div className="page my-page">
    <Title>我的</Title>
    <section className="identity-card card">
      <span className="app-avatar"><img src="/mark.svg" alt=""/></span>
      <div><h2>流光账本</h2><p><ShieldCheck size={13}/>数据仅保存在本机</p></div>
      <span className="version">v1.2.0</span>
    </section>
    <h3 className="setting-title">账本管理</h3>
    <div className="card grouped">
      <SettingRow icon={Wallet} label="我的账户" color="iris" action={<><span className="setting-count">{data.accounts.length} 个</span><ChevronRight size={17}/></>} onClick={()=>open({kind:'accounts'})}/>
      <SettingRow icon={Shapes} label="收支分类" color="peach" onClick={()=>open({kind:'categories'})}/>
      <SettingRow icon={CircleGauge} label="预算管理" color="mint" onClick={()=>open({kind:'budgets'})}/>
    </div>
    <h3 className="setting-title">外观与隐私</h3>
    <div className="card grouped">
      <SettingRow icon={settings.theme==='dark'?Moon:Sun} color="iris" label="深色模式" action={<Switch checked={settings.theme==='dark'} label="深色模式" onClick={()=>preference({theme:settings.theme==='dark'?'light':'dark'})}/>}/>
      <SettingRow icon={EyeOff} label="隐藏金额" color="blue" action={<Switch label="隐藏金额" checked={settings.hidden} onClick={()=>preference({hidden:!settings.hidden})}/>}/>
      <div className="material-row">
        <div className="material-title"><span className="setting-icon tint-sky"><Droplets size={19}/></span><b>玻璃效果</b></div>
        <Segments small label="玻璃效果" options={[['glass','液态玻璃'],['frost','轻量玻璃']]} value={mode} onChange={select}/>
      </div>
      {rendering==='flat'&&<p className="material-note">{reduced?'已减少动效，暂停玻璃折射。':'当前系统使用静态效果。'}</p>}
      <SettingRow icon={WandSparkles} label="减少动效" color="lilac" action={<Switch label="减少动效" checked={settings.reduced} onClick={()=>preference({reduced:!settings.reduced})}/>}/>
    </div>
    <h3 className="setting-title">本地数据</h3>
    <div className="card grouped">
      <SettingRow icon={DatabaseBackup} color="mint" label="备份与迁移" detail="密码加密备份、恢复和 CSV 导出" onClick={()=>open({kind:'backup'})}/>
      <SettingRow icon={Info} color="sky" label="关于流光账本" onClick={()=>open({kind:'about'})}/>
    </div>
    <p className="help text-center mt-4">卸载前请导出备份，并妥善保存密码。</p>
  </div>
}

export function About() {
  return <>
    <PanelTitle title="关于流光账本"/>
    <div className="panel-scroll about">
      <div className="app-avatar"><img src="/mark.svg" alt=""/></div>
      <h2>流光账本</h2><span className="muted">版本 1.2.0</span>
      <div className="card about-notes">
        <h3><ShieldCheck size={18}/>离线使用</h3>
        <p>账单、账户、预算和存钱目标保存在本机应用数据里。无需登录，没有广告、云同步或数据上报。</p>
        <h3><FolderLock size={18}/>数据由你保管</h3>
        <p>金额隐藏仅遮盖界面。密码加密仅适用于主动导出的加密 JSON 备份。普通 JSON、CSV 和本机账本未使用此密码加密。</p>
        <p>清除应用数据或卸载后，需要使用已导出的 JSON 文件恢复。建议定期备份到另一台设备并验证可以读取。</p>
        <h3>计算口径</h3>
        <p>币种为人民币。总资产等于账户余额之和，转账只在账户间移动余额。独立存钱本不影响总资产、收支和预算。</p>
        <p>目标按存入减取出计算。每日和每月建议按剩余金额分别均摊，均为向上取整到分的参考值。</p>
      </div>
    </div>
  </>
}

import type { OpenLayer } from '../ui/state'
import { Accounts, Categories, LabelEditor } from './Manage'
import { Backup, ImportBackup, ExportBackup, Confirm, ClearData } from './Backup'

type DataPanel=Extract<OpenLayer,{kind:'accounts'|'categories'|'accountEdit'|'categoryEdit'|'backup'|'export'|'import'|'clear'|'confirm'}>

export default function DataLayer({layer:p}:{layer:DataPanel}) {
  switch(p.kind) {
    case 'accounts':return <Accounts/>
    case 'categories':return <Categories type={p.type}/>
    case 'accountEdit':return <LabelEditor type="account" id={p.id}/>
    case 'categoryEdit':return <LabelEditor type={p.type} id={p.id}/>
    case 'backup':return <Backup/>
    case 'export':return <ExportBackup/>
    case 'import':return <ImportBackup/>
    case 'clear':return <ClearData/>
    case 'confirm':return <Confirm onConfirm={p.onConfirm} title={p.title} message={p.message} danger={p.danger} label={p.label}/>
  }
}


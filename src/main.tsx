import { Component, type ReactNode, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { LazyMotion, domMax } from 'motion/react'
import { LedgerApp } from './App'
import './styles/base.css'
import './styles/home.css'
import './styles/forms.css'
import './styles/pages.css'
import './styles/daily.css'
import './styles/liquid.css'

class SafeRoot extends Component<{children:ReactNode},{error:boolean}> {
  state = {error:false}
  static getDerivedStateFromError(){return {error:true}}
  render(){
    if(this.state.error)return <main className="error-page">
      <img src="/mark.svg" alt=""/><h1>账本暂时无法打开</h1>
      <p>请检查剩余存储空间和系统 WebView，重试前请勿清除应用数据。</p>
      <button type="button" className="btn primary" onClick={()=>location.reload()}>重新加载</button>
    </main>
    return this.props.children
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode><SafeRoot><LazyMotion features={domMax} strict><LedgerApp/></LazyMotion></SafeRoot></StrictMode>
)

import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { mkdir, access } from 'node:fs/promises'
import path from 'node:path'
import dayjs from 'dayjs'
import assert from 'node:assert/strict'

export const out=path.resolve('.qa')
export const today=dayjs().format('YYYY-MM-DD')
export const month=today.slice(0,7)
async function chrome() {
  const choices=[process.env.CHROME_BIN,'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/google-chrome','/usr/bin/chromium'].filter(Boolean)
  for(const choice of choices) {
    try {await access(choice);return choice} catch { /* try next */ }
  }
  throw Error('Set CHROME_BIN to a Chromium executable')
}

export async function run(fn) {
  await mkdir(out,{recursive:true})
  const server=await preview({preview:{host:'127.0.0.1',port:42061,open:false,strictPort:false}})
  const browser=await chromium.launch({executablePath:await chrome(),headless:true,args:['--disable-background-networking','--disable-sync','--no-first-run']})
  const context=await browser.newContext({
    viewport:{width:393,height:852},deviceScaleFactor:1,isMobile:true,hasTouch:true,
    locale:'zh-CN',timezoneId:'Asia/Shanghai',colorScheme:'dark',acceptDownloads:true,
  })
  const page=await context.newPage()
  const errors=[]
  page.setDefaultTimeout(5500)
  page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message)})
  page.on('console',m=>{if(['error','warning'].includes(m.type())) console.log(m.type(),m.text().slice(0,200))})
  await context.route('**/*',route=>{
    const url=route.request().url()
    if(!url.startsWith('http://127.0.0.1:')){errors.push(url);return route.abort()}
    return route.continue()
  })
  const settle=async(ms=350)=>page.waitForTimeout(ms)
  const click=async(locator,delay=320)=>{await locator.first().click();await settle(delay)}
  const active=page.locator('.main-shell:not([inert]), .layer:not([inert])')
  const button=name=>active.getByRole('button',{name,exact:true}).or(active.getByRole('tab',{name,exact:true}))
  const tap=async(name,delay)=>click(button(name),delay)
  const txt=(v)=>page.getByText(v,{exact:true})
  const shot=async(name,delay=480)=>{
    await settle(delay)
    await page.screenshot({path:path.join(out,name+'.png')})
    console.log('Captured',name)
  }
  const api={context,page,errors,settle,click,button,tap,txt,shot}
  try {
    const {port}=server.httpServer.address()
    await page.goto('http://127.0.0.1:'+port,{waitUntil:'networkidle'})
    await page.locator('.asset-card').waitFor()
    await fn(api)
    assert.deepEqual(errors,[])
  } catch(e) {
    await shot('failure',50)
    console.log((await page.locator('body').innerText()).slice(-750))
    throw e
  } finally {
    await browser.close()
    server.httpServer.close()
  }
}

// Demo data exists solely inside a discarded browser context, and is never shipped.
export async function seed(page,options={}) {
  await page.evaluate(async ({options,today,month})=>{
    const req=indexedDB.open('FlowLedger')
    const db=await new Promise((res,rej)=>{req.onsuccess=()=>res(req.result);req.onerror=()=>rej(req.error)})
    const read=(name)=>new Promise((res,rej)=>{
      const request=db.transaction(name).objectStore(name).getAll()
      request.onsuccess=()=>res(request.result)
      request.onerror=()=>rej(request.error)
    })
    const [accounts,categories]=await Promise.all([read('accounts'),read('categories')])
    const cat=name=>categories.find(x=>x.name===name).id
    let time=Date.now()-300000
    const id=()=>({id:crypto.randomUUID(),createdAt:time++})
    const d=(n)=>month+'-'+String(Math.max(1,Number(today.slice(-2))-n)).padStart(2,'0')
    const spend=(n,c,amount,note,a=0)=>({...id(),date:d(n),accountId:accounts[a].id,type:'expense',amount,note,categoryId:cat(c)})
    const earn=(n,c,amount,note)=>({...id(),date:d(n),accountId:accounts[2].id,type:'income',amount,note,categoryId:cat(c)})
    const transactions=[
      earn(25,'工资',1450000,'本月薪资'),spend(24,'居家',218000,'房租',2),spend(21,'旅行',42900,'高铁票',1),
      spend(18,'餐饮',26800,'生日聚餐'),spend(16,'日用',10380,'家居用品'),spend(13,'娱乐',9180,'电影票',1),
      spend(13,'餐饮',35500,'海鲜自助'),spend(11,'餐饮',14380,'烤肉'),spend(10,'交通',21000,'加油',1),
      spend(9,'日用',6930,'清洁用品'),spend(7,'餐饮',28900,'火锅',1),spend(6,'交通',6250,'晚高峰打车'),
      spend(4,'饮品',2350,'果汁'),spend(3,'购物',39800,'运动鞋',1),earn(2,'兼职',120000,'设计稿'),
      spend(1,'娱乐',4800,'展览门票'),spend(1,'购物',15900,'生活超市',1),
      spend(0,'饮品',1850,'冰拿铁',1),spend(0,'交通',320,'地铁'),spend(0,'餐饮',3680,'工作午餐')
    ]
    const date=new Date(today+'T00:00:00Z')
    const future=(n)=>new Date(+date+n*86400000).toISOString().slice(0,10)
    const goals=[
      {...id(),name:'应急储备金',icon:'shield',color:'blue',target:1000000,deadline:null,note:''},
      {...id(),name:'全画幅相机',icon:'camera',color:'iris',target:1200000,deadline:future(124),note:''},
      {...id(),name:'冰岛极光之旅',icon:'mountain',color:'mint',target:2000000,deadline:future(86),note:'明年冬天，去看一次极光。'},
    ]
    const entries=[[0,300000,18],[1,480000,15],[2,520000,10],[2,380000,7],[2,350000,1]].map(([i,amount,delta])=>({
      ...id(),goalId:goals[i].id,date:d(delta),amount,note:delta===1?'月末结余':'',type:'deposit',
    }))
    const budgets=[
      {...id(),month,categoryId:null,amount:850000},{...id(),month,categoryId:cat('餐饮'),amount:180000},
      {...id(),month,categoryId:cat('购物'),amount:90000},
    ]
    accounts[0].opening=options.large?99999999999:884015
    accounts[1].opening=370230
    accounts[2].opening=2455200
    accounts[3].opening=9000
    const volume=accounts.reduce((s,a)=>s+Math.abs(a.opening),0)+transactions.reduce((s,t)=>s+t.amount,0)+
      entries.reduce((s,e)=>s+e.amount,0)+goals.reduce((s,g)=>s+g.target,0)
    const rows={accounts,transactions,goals,entries,budgets,meta:[{key:'ledger',volume,settings:{theme:options.light?'light':'dark',hidden:false,reduced:false}}]}
    const tx=db.transaction(Object.keys(rows),'readwrite')
    for(const [name,array] of Object.entries(rows)){
      const store=tx.objectStore(name)
      store.clear()
      for(const row of array)store.put(row)
    }
    await new Promise((res,rej)=>{tx.oncomplete=res;tx.onabort=()=>rej(tx.error)})
    db.close()
  },{options,today,month})
  await page.reload({waitUntil:'networkidle'})
}


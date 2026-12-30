import { run, seed, out } from './browser.mjs'
import { writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'

// Measure click -> first moving frame and frame cadence, not page startup or
// Playwright dispatch latency. Only the first editor open after each reload counts.
// Optional reference: the local, self-contained Phase 1 prototype.
const baseline=process.env.FLOW_PREVIEW_HTML
const count=Number(process.env.FLOW_SAMPLES||7)
const cpu=Number(process.env.FLOW_CPU||1)
const quantile=(items,q)=>[...items].sort((a,b)=>a-b)[Math.ceil(items.length*q)-1]
const med=items=>quantile(items,.5)
await run(async({page,context,settle})=>{
  await seed(page)
  const root=page.url()
  const sampleUrl=new URL('/prototype.html',root).href
  if(baseline)await page.route(sampleUrl,route=>route.fulfill({path:resolve(baseline),contentType:'text/html; charset=utf-8'}))
  if(cpu>1){
    const cdp=await context.newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:cpu})
  }
  const results=[]
  for(let index=0;index<count;index++){
    const kinds=baseline?(index%2?['release','preview']:['preview','release']):['release']
    for(const kind of kinds){
      await page.goto(kind==='release'?root:sampleUrl,{waitUntil:'load'})
      await page.locator('.flow-add').waitFor()
      await settle(1000)
      const bottom=await page.locator('.flow-add').boundingBox()
      await page.evaluate(()=>{
        const log={frames:[],tasks:[],opened:0,first:0,mounted:0}
        window.bench=log
        const observer=new PerformanceObserver(list=>{
          for(const e of list.getEntries())if(log.opened&&e.startTime>=log.opened-5)log.tasks.push(e.duration)
        })
        observer.observe({entryTypes:['longtask']})
        document.addEventListener('click',()=>{
          log.opened=performance.now()
          const added=new MutationObserver(()=>{
            if(document.querySelector('.bill-sheet')){
              log.mounted=performance.now()-log.opened
              added.disconnect()
            }
          })
          added.observe(document.querySelector('.app'),{childList:true,subtree:true})
          const tick=()=>{
            const d=performance.now()-log.opened
            const sheet=document.querySelector('.layer .sheet')
            const r=sheet?.getBoundingClientRect()
            if(!log.first&&r&&r.top<innerHeight-2&&r.height>100)log.first=d
            log.frames.push(d)
            if(d<400)requestAnimationFrame(tick)
            else observer.disconnect()
          }
          requestAnimationFrame(tick)
        },{capture:true,once:true})
      })
      await page.touchscreen.tap(bottom.x+bottom.width/2,bottom.y+25)
      await page.waitForFunction(()=>window.bench.frames.at(-1)>=400)
      const sample=await page.evaluate(()=>window.bench)
      assert.ok(sample.first&&sample.mounted,'the first click should show the full editor')
      assert.equal(await page.locator('.bill-sheet .keypad button').count(),19)
      const gaps=sample.frames.map((t,i,frames)=>t-(frames[i-1]||0))
      const result={kind,mount:sample.mounted,first:sample.first,worst:Math.max(...gaps),long:sample.tasks.length,
        gapsOver25:gaps.filter(n=>n>25).length,frames:sample.frames.length}
      results.push(result)
      console.log(index+1,kind,Object.fromEntries(Object.entries(result).filter(([k])=>k!=='kind').map(([k,v])=>[k,+v.toFixed(1)])))
    }
  }
  const summary={}
  for(const kind of new Set(results.map(s=>s.kind))){
    const entries=results.filter(e=>e.kind===kind)
    summary[kind]={medianMount:+med(entries.map(s=>s.mount)).toFixed(1),
      medianFirstVisible:+med(entries.map(s=>s.first)).toFixed(1),
      medianWorstGap:+med(entries.map(s=>s.worst)).toFixed(1),medianOver25:med(entries.map(s=>s.gapsOver25)),
      longTasks:entries.reduce((n,s)=>n+s.long,0)}
  }
  console.log('First open after a fresh page load, milliseconds',summary)
  await writeFile(join(out,'performance-'+cpu+'x.json'),JSON.stringify({count,cpu,summary,results},null,2))
})


import assert from 'node:assert/strict'
import { run, seed } from './browser.mjs'

const screens=[[320,640],[360,740],[393,852],[412,915],[480,960]]
await run(async ({page,settle,shot,tap,txt,click})=>{
  const flags=[]
  async function check(name){
    const issues=await page.evaluate(()=>{
      const out=[]
      const active=document.querySelector('.layer:not([inert])')||document.querySelector('.main-shell')
      for(const el of active.querySelectorAll('.page,.sheet,.quick-sheet,.panel,.panel-scroll,.sheet-body,.quick-body,.record-row,.card,.asset-grid,.asset-grid>span,.hero-amount,.goal-head,.target-summary,.plan-split,.rank-row,.stat-split,.tile-value,.goal-ring,.flow-add,.lg-tab,.flat-tabs button,.day-heading,.amount-input,.toast,.segments,.setting-row,.material-row,.month-grid')) {
        if (el.scrollWidth-el.clientWidth>3&&el.clientWidth>0) out.push(el.className+': width '+el.scrollWidth+' > '+el.clientWidth)
      }
      for(const el of active.querySelectorAll('.asset-grid>.num,.keypad,.liquid-nav,.sticky-actions,.panel-title,.asset-card,.plan-card,.savings-hero,.day-list,.summary-net,.btn,.goal-numbers,.goal-choice')) {
        const r=el.getBoundingClientRect()
        if (r.left< -1||r.right>innerWidth+1)out.push(el.className+': outside screen')
      }
      const assets=active.querySelector('.asset-grid')
      if(assets) {
        const cols=[...assets.children].map(e=>e.querySelector('.num').getBoundingClientRect())
        if (cols[0].right>=cols[1].left||cols[1].right>=cols[2].left)out.push('asset-grid overlap')
      }
      const pad=active.querySelector('.keypad')
      if(pad&&pad.getBoundingClientRect().bottom>innerHeight+1)out.push('keypad below viewport')
      if(pad?.classList.contains('calculator-pad')){
        const buttons=[...pad.querySelectorAll('button')]
        if(buttons.length!==19)out.push('calculator keys missing')
        for(const button of buttons){
          const rect=button.getBoundingClientRect()
          if(rect.width<44||rect.height<43.95)out.push('small tap area')
          if(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)?.closest('button')!==button)out.push('unreachable '+button.textContent)
        }
        const display=active.querySelector('.calc-values output').getBoundingClientRect()
        const label=active.querySelector('.calculator-display small').getBoundingClientRect()
        if(display.left<label.right)out.push('amount overlaps category')
      }
      const day=active.querySelector('.stat-day')
      if(day && day.querySelector('button[aria-label=下一天]').getBoundingClientRect().right>day.querySelector('.eye').getBoundingClientRect().left)out.push('next day overlaps privacy')
      const calendar=active.querySelector('.calendar-days')
      if(calendar&&calendar.getBoundingClientRect().bottom>innerHeight+1)out.push('calendar cut off')
      return out
    })
    if(issues.length) {
      console.log('layout issues',name,issues)
      flags.push({name,issues})
      await shot('layout-'+name,10)
    }
  }
  await seed(page)
  for (const [w,h] of screens) {
    await page.setViewportSize({width:w,height:h})
    await page.evaluate(([w])=>{
      const el=document.documentElement
      el.style.setProperty('--safe-area-inset-top',w<350?'22px':'40px')
      el.style.setProperty('--safe-area-inset-bottom',w<350?'18px':'30px')
    },[w])
    await settle(380)
    await check('home'+w)
    await tap('记账')
    await check('quick'+w)
    if(w===393) await shot('phone-pad',100)
    await page.keyboard.type('999999999.99+999999999.99-999999999.99')
    await settle(100)
    await check('calculation'+w)
    await tap('记账日期')
    await check('calendar'+w)
    await tap('今天')
    await tap('清零',80)
    await tap('转账')
    await check('transfer'+w)
    await tap('关闭')
    await tap('存钱')
    await check('goal-list'+w)
    await click(txt('冰岛极光之旅'))
    await check('goal-detail'+w)
    await tap('返回')
    await tap('统计')
    await settle(380)
    await check('stats'+w)
    await tap('日度')
    await check('day'+w)
    await tap('月度')
    await page.locator('.page-scroll').evaluate(el=>el.scrollTop=el.scrollHeight)
    if(w===393)await shot('charts',290)
    await tap('首页')
  }
  console.log('Completed five safe-area viewport checks')
  await page.setViewportSize({width:360,height:740})
  await seed(page,{large:true,light:true})
  await check('large')
  const size=await page.locator('.hero-amount>.num').evaluate(el=>parseFloat(getComputedStyle(el).fontSize))
  assert.ok(size>=24 && size<=35,'Ten-digit balance should scale down gradually on compact screens')
  await shot('large-amount',100)
  await tap('记账')
  const r=await page.locator('.handle').boundingBox()
  await page.mouse.move(r.x+r.width/2,r.y+9)
  await page.mouse.down()
  await page.mouse.move(r.x+r.width/2,r.y+170,{steps:12})
  await page.mouse.up()
  await settle(450)
  assert.equal(await page.locator('.sheet').count(),0,'Sheet must dismiss via handle')
  console.log('PASS handle swipe')
  assert.deepEqual(flags,[])
})


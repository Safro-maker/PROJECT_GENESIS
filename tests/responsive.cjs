// Run from the repository root with Node and Playwright installed.
// CHROME_PATH can point to Chrome or Edge. No persistent user profile is used.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const fs = require('node:fs')
const path = require('node:path')

const executable = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const target = process.env.GENESIS_URL || pathToFileURL(path.resolve('index.html')).href
const out = path.resolve('artifacts')
fs.mkdirSync(out, {recursive:true})

async function run(browser) {
  const page = await browser.newPage({
    viewport:{width:390,height:844}, hasTouch:true, isMobile:true, reducedMotion:'reduce'
  })
  const errors = []
  page.setDefaultTimeout(7500)
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', item => { if(item.type()==='error')errors.push(item.text()) })
  const act = name => page.locator('[data-act="'+name+'"]:visible').first()
  const tap = name => act(name).tap()
  const show = selector => page.locator(selector).first().waitFor({state:'visible'})
  const absent = selector => page.locator(selector).first().waitFor({state:'hidden'})
  const stable = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  const screenshot = async title => {
    await stable()
    await page.screenshot({path:path.join(out,'responsive-'+title+'.png')})
  }
  async function size(width,height) {
    await page.setViewportSize({width,height})
    await stable()
  }
  async function fit(title) {
    await stable()
    const issues = await page.evaluate(() => {
      const bad = []
      const modal = document.querySelector('dialog[open]')
      const nodes = modal ? '#body,.an-table' : '#top,#workspace,#left,#right,#detail,#countries,#stage,.mapTop,.mapFoot,#feed'
      for (const el of document.querySelectorAll(nodes)) {
        if (el.clientWidth && el.scrollWidth > el.clientWidth+1) bad.push([el.id||el.className,el.scrollWidth-el.clientWidth])
      }
      if (!modal) {
        const rect = s => document.querySelector(s).getBoundingClientRect()
        if (rect('#clock').right > rect('.time').left) bad.push('clock overlaps speed')
        if (rect('#atlas').height < 110 || rect('#atlas').width < 240) bad.push('map collapsed')
      }
      return bad
    })
    assert.deepEqual(issues,[],title)
    assert.deepEqual(errors,[])
  }
  await page.goto(target)
  await tap('create')
  await show('#preview')
  await fit('world configuration')
  await tap('generate')
  await show('#game')
  await absent('#busy')
  await absent('#left')
  await absent('#right')
  await fit('portrait')
  await screenshot('portrait')
  await tap('left')
  await tap('analytics')
  await page.locator('[data-view="compare"]').tap()
  await page.locator('[data-metric="tech"]').tap()
  await fit('comparative chart')
  await screenshot('phone-analysis')
  await tap('close')
  await tap('markets')
  await show('.mk-root')
  await fit('market history')
  await screenshot('phone-markets')
  await tap('close')
  await page.locator('.nation').first().tap()
  await absent('#left')
  await show('#right')
  await tap('tab:transport')
  await fit('freight routes')
  await screenshot('phone-transport')
  await page.locator('.corridor').first().tap()
  await fit('route detail')
  await tap('right')
  for (const mode of ['transport','resources','population','political']) {
    await tap('layers')
    await tap('layers:'+mode)
    await fit('layer '+mode)
  }
  await tap('replay')
  await page.locator('#pastBack').tap()
  await fit('border history')
  await tap('close')
  await tap('worldHistory')
  await fit('event search')
  await page.locator('#events .news').first().tap()
  await fit('event detail')
  await tap('close')
  await size(844,390)
  await fit('landscape')
  await tap('left')
  await fit('landscape rankings')
  await tap('right')
  await absent('#left')
  await fit('landscape profile')
  await tap('right')
  await screenshot('landscape')
  await size(320,568)
  await fit('small portrait')
  await tap('advance')
  await fit('time dialog')
  await tap('close')
  await tap('settings')
  await page.selectOption('#lang','1')
  await tap('preferences')
  await fit('English')
  await size(800,1024)
  await tap('right')
  await fit('tablet')
  await size(1024,768)
  await show('#left')
  await show('#right')
  await fit('narrow desktop')
  await screenshot('narrow')
  await page.keyboard.press('F6')
  assert.equal(await page.evaluate(()=>document.activeElement.id),'brand')
  await page.keyboard.press('Tab')
  await show('#left')
  assert.notEqual(await page.evaluate(()=>document.activeElement.id),'brand')
  await page.keyboard.press('F6')
  await page.keyboard.press('Tab')
  await absent('#left')
  await absent('#right')
  await page.keyboard.press('Tab')
  await show('#right')
  await size(390,844)
  await absent('#left')
  await absent('#right')
  await fit('return to portrait')
  console.log('PASS '+browser.version()+' — layout, touch controls, dialogs and keyboard navigation')
}

;(async () => {
  const browser = await chromium.launch({executablePath:fs.existsSync(executable)?executable:undefined,headless:true})
  try { await run(browser) } finally { await browser.close() }
})().catch(err=>{console.error(err);process.exitCode=1})

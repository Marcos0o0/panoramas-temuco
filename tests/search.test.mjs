import {test, before, after} from 'node:test'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {items} from './demo.mjs'

import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'

const server=createServer(async (req,res)=>{
  if(req.url.startsWith('/_astro/') && !req.url.includes('..')) {
    res.setHeader('Content-Type',req.url.endsWith('.css')?'text/css':'text/javascript')
    res.end(await readFile('dist'+req.url))
    return
  }
  if(req.url!=='/') {
    res.writeHead(404).end()
    return
  }
  res.setHeader('Content-Type','text/html')
  res.end(await readFile('dist/index.html'))
})
before(()=>new Promise(resolve=>server.listen(0,'127.0.0.1',resolve)))
after(()=>server.close())

for(const width of [390,1280]) test('Búsquedas en '+width, async t=>{
  const browser=await chromium.launch({channel:'chrome'})
  t.after(()=>browser.close())
  const page=await browser.newPage({viewport:{width,height:900}})
  await page.route('**/api/panoramas',route=>route.fulfill({json:items}))
  await page.goto('http://127.0.0.1:'+server.address().port)
  await page.locator('.card').first().waitFor()
  await page.locator('[data-day=weekend]').click()
  await page.locator('summary').click()
  await page.check('[name=free]')
  await page.check('[name=family]')
  assert.equal(await page.locator('.card').count(),1)
  assert.match(await page.locator('.card').innerText(),/Feria.*Gratis/)
  await page.locator('summary').click()
  await page.screenshot({fullPage:true,path:'public/agenda-'+width+'.png'})
  await page.locator('summary').click()
  await page.locator('[type=reset]').click()
  await page.fill('[name=q]','cine')
  await page.fill('[name=after]','19:00')
  const cinema=await page.locator('.card').innerText()
  assert.match(cinema,/20:30/)
  assert.match(cinema,/Precio por confirmar/)
  assert.doesNotMatch(cinema,/18:00/)
  await page.locator('[data-mode=places]').click()
  await page.selectOption('[name=sector]','Centro')
  assert.match(await page.locator('.card').innerText(),/Paseo por el centro/)
  await page.locator('.card').click()
  await page.locator('dialog[open]').waitFor()
  assert.match(page.url(),/#paseo$/)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
})

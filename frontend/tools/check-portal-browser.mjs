import assert from 'node:assert/strict'
import { withBrowser } from './browser-session.mjs'
await withBrowser('http://127.0.0.1:5186/portal.html',async({evaluate,call,until,delay,errors,requests})=>{
  await until(()=>evaluate("document.querySelector('h1')?.textContent.toLowerCase().includes('gestionar el agua')"),'Compiled portal did not load')
  assert(await evaluate("[...document.querySelectorAll('a')].some(link=>link.textContent==='Abrir demo'&&link.getAttribute('href')==='/')"),'Dashboard link missing')
  for(const width of [1440,768,390,360]){await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});for(const theme of ['light','dark']){await evaluate(`document.documentElement.dataset.theme='${theme}'`);await delay(80);assert(await evaluate('document.documentElement.scrollWidth<=innerWidth'),`Portal overflow ${width}/${theme}`)}}
  assert.equal(errors.length,0);assert(!requests.some(url=>/\/monitoring\//.test(url)),'Portal unexpectedly queried monitoring data')
  console.log('Edge: compiled marketing portal, dashboard links, themes/four widths, no monitoring requests or uncaught exceptions passed.')
})

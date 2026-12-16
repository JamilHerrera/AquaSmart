import assert from 'node:assert/strict'
import { resolve, join } from 'node:path'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { withBrowser } from './browser-session.mjs'
const root=resolve('.').replaceAll('\\','/')
await withBrowser('http://127.0.0.1:5184/',async({evaluate,call,until,delay,errors})=>{
  await until(()=>evaluate("document.querySelector('h1')?.textContent.includes('ArUco')"),'Laboratory unavailable')
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false})
  await evaluate(`(async()=>{const {mountScanner}=await import('/@fs/${root}/labs/aruco/scannerFixture.tsx');window.industrialFixture=mountScanner(true)})()`)
  await until(()=>evaluate("document.querySelector('.viewer-stage canvas')?.dataset.rendered==='true'"),'Industrial viewer did not render')
  const folder=await mkdtemp(join(tmpdir(),'aquasmart-industrial-visual-'))
  for(const [label,name] of [['Exterior','exterior'],['Transparente','transparent'],['Sensores','sensors']]){
    await evaluate(`[...document.querySelectorAll('dialog button')].find(b=>b.textContent==='${label}').click();document.querySelector('.viewer-stage').scrollIntoView({block:'center'})`)
    await delay(180)
    const clip=await evaluate("(()=>{const r=document.querySelector('.viewer-stage').getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height,scale:1}})()")
    const screenshot=(await call('Page.captureScreenshot',{clip})).data
    await writeFile(join(folder,`${name}.png`),Buffer.from(screenshot,'base64'))
  }
  for(const level of [0,15,50,65,100]){
    await evaluate(`window.industrialFixture.updateLevel(${level})`)
    await until(()=>evaluate(`document.querySelector('.viewer-stage canvas').dataset.level==='${level}'`),'Incorrect displayed level')
  }
  for(const width of [1440,768,390,360]){
    await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false})
    for(const theme of ['light','dark']){
      await evaluate(`document.documentElement.dataset.theme='${theme}'`);await delay(80)
      assert(await evaluate("document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth+1"),`Overflow ${width}/${theme}`)
    }
  }
  await evaluate("[...document.querySelectorAll('dialog button')].find(b=>b.textContent==='Cerrar').click()")
  assert.equal(await evaluate("document.querySelectorAll('.viewer-stage canvas').length"),0)
  assert.equal(errors.length,0)
  console.log('Edge: industrial modes, requested levels, themes/four widths, real viewer and cleanup passed. Synthetic fixture only.')
  console.log(`Synthetic screenshots: ${folder}`)
})

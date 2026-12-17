import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { withBrowser } from './browser-session.mjs'
const root = resolve('.').replaceAll('\\','/')
await withBrowser('http://127.0.0.1:5184/', async ({evaluate,call,until,delay,errors,requests}) => {
  await until(() => evaluate("document.querySelector('h1')?.textContent.includes('ArUco')"), 'Laboratory unavailable')
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false})
  await evaluate(`(async()=>{
    const {markerImage}=await import('/@fs/${root}/labs/aruco/fixtures.ts');
    const {mountScanner}=await import('/@fs/${root}/labs/aruco/scannerFixture.tsx');
    const canvas=document.createElement('canvas');canvas.width=640;canvas.height=480;const drawing=canvas.getContext('2d');
    window.scanFixture={id:0,streams:[]};
    function draw(){const image=markerImage(window.scanFixture.id);drawing.putImageData(new ImageData(image.data,640,480),0,0)}draw();
    navigator.mediaDevices.getUserMedia=async()=>{const stream=canvas.captureStream(30);window.scanFixture.streams.push(stream);return stream};
    window.scanFixture.timer=setInterval(draw,40);window.scanFixture.component=mountScanner();
  })()`)
  await until(() => evaluate("document.querySelector('.tank-scanner')?.open"), 'Scanner modal unavailable')
  assert.equal(await evaluate('window.scanFixture.streams.length'),0, 'Camera started without explicit action')
  await evaluate("[...document.querySelectorAll('dialog button')].find(b=>b.textContent==='Activar cámara').click()")
  for (const id of [0,1,2,0]) {
    await evaluate(`window.scanFixture.id=${id}`)
    const tankId = `30000000-0000-4000-8000-${String(id+1).padStart(12,'0')}`
    await until(() => evaluate(`document.querySelector('.scanner-model')?.dataset.tankId==='${tankId}' && document.querySelector('.scanner-model')?.dataset.tracked==='true'`), `Model for ID ${id} did not anchor`)
    assert(await evaluate(`document.querySelector('[aria-label="Tanque identificado"]').textContent.includes('Tanque sintético ${id}')`),'Wrong tank information')
  }
  await evaluate("document.querySelector('.scanner-stage').scrollIntoView({block:'center'})")
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
  await delay(150)
  const rectangle = await evaluate("(() => { const r=document.querySelector('.scanner-stage').getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,scale:1} })()")
  assert(rectangle.y>=0 && rectangle.y+rectangle.height<=1000,'Stage must be visible for pixel verification')
  const first=(await call('Page.captureScreenshot',{clip:rectangle})).data
  await evaluate('window.scanFixture.component.updateLevel(75)')
  await until(() => evaluate("document.querySelector('.scanner-model').dataset.level==='75'"),'Existing telemetry did not update water')
  await delay(100)
  assert((await call('Page.captureScreenshot',{clip:rectangle})).data!==first,'Water update did not change visible stage pixels')
  const modeImages=[]
  for(const label of ['Exterior','Transparente','Sensores']) {
    await evaluate(`[...document.querySelectorAll('dialog button')].find(b=>b.textContent==='${label}').click()`)
    await delay(150)
    assert(await evaluate(`[...document.querySelectorAll('dialog button')].find(b=>b.textContent==='${label}').getAttribute('aria-pressed')==='true'`),'AR mode selection missing')
    modeImages.push((await call('Page.captureScreenshot',{clip:rectangle})).data)
  }
  assert.equal(new Set(modeImages).size,3,'Industrial AR modes did not change rendered pixels')
  await evaluate('window.scanFixture.id=null')
  await until(() => evaluate("document.querySelector('.scanner-model').dataset.tracked==='false' && !document.querySelector('.scanner-model').dataset.tankId"),'Model retained after loss')
  await evaluate('window.scanFixture.id=2')
  await until(() => evaluate("document.querySelector('.scanner-model').dataset.tracked==='true'"),'Model did not recover')
  for (const width of [1440,768,390,360]) {
    await call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false})
    for (const theme of ['light','dark']) {
      await evaluate(`document.documentElement.dataset.theme='${theme}'`);await delay(80)
      assert(await evaluate("document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth+1"),`Scanner overflow ${width}/${theme}`)
    }
  }
  await evaluate("[...document.querySelectorAll('dialog button')].find(b=>b.textContent==='Detener cámara').click()")
  assert(await evaluate("window.scanFixture.streams.every(s=>s.getTracks().every(t=>t.readyState==='ended'))"),'Camera track leak')
  assert.equal(await evaluate("document.querySelectorAll('.scanner-model').length"),0,'GPU canvas leaked')
  await evaluate("[...document.querySelectorAll('dialog button')].find(b=>b.textContent==='Cerrar escáner').click();clearInterval(window.scanFixture.timer)")
  assert.equal(errors.length,0)
  assert(!requests.some(url=>/^https?:/.test(url)&&new URL(url).origin!=='http://127.0.0.1:5184'),'External request')
  console.log('Edge integrated scanner: IDs 0/1/2, real Three overlay, telemetry pixels, loss/recovery, themes/four widths, explicit camera and cleanup. Synthetic stream only; physical overlay NOT validated.')
})

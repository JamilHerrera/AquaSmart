import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {withBrowser} from './browser-session.mjs'
const root=resolve('.').replaceAll('\\','/')
for(const augmented of [false,true])await withBrowser('http://127.0.0.1:5184/',async({evaluate,call,until,delay,errors})=>{
  await until(()=>evaluate("document.querySelector('h1')?.textContent.includes('ArUco')"),'Lab unavailable')
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false})
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]})
  await evaluate(`(async()=>{
    const {mountScanner}=await import('/@fs/${root}/labs/aruco/scannerFixture.tsx');const {markerImage}=await import('/@fs/${root}/labs/aruco/fixtures.ts');
    const canvas=document.createElement('canvas');canvas.width=640;canvas.height=480;const ctx=canvas.getContext('2d');const draw=()=>{const image=markerImage(0);ctx.putImageData(new ImageData(image.data,640,480),0,0)};draw();
    window.finalFixture={streams:[],timer:setInterval(draw,40)};navigator.mediaDevices.getUserMedia=async()=>{const stream=canvas.captureStream(30);window.finalFixture.streams.push(stream);return stream};
    window.finalFixture.app=mountScanner(${!augmented});
  })()`)
  await until(()=>evaluate("document.querySelector('dialog')?.open"),'Modal missing')
  const canvas=augmented?'.scanner-model':'.viewer-stage canvas'
  if(augmented){await evaluate("[...document.querySelectorAll('dialog button')].find(b=>b.textContent==='Activar cámara').click()");await until(()=>evaluate("document.querySelector('.scanner-model')?.dataset.tracked==='true'"),'AR did not track')}
  else await until(()=>evaluate("document.querySelector('.viewer-stage canvas')?.dataset.rendered==='true'"),'Model did not render')
  await evaluate(`document.querySelector('${canvas}').scrollIntoView({block:'center'})`);await delay(300)
  const clip=await evaluate(`(()=>{const r=document.querySelector('${canvas}').getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height,scale:1}})()`)
  async function pixels(){return(await call('Page.captureScreenshot',{clip})).data}
  const moving=await pixels();await delay(450);assert((await pixels())!==moving,'Positive flow did not animate')
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await delay(250)
  const reduced=await pixels();await delay(350);assert((await pixels())===reduced,'Reduced motion did not stop flow')
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]})
  await evaluate('window.finalFixture.app.setVisual({inlet:0,outlet:0})');await delay(250)
  const zero=await pixels();await delay(350);assert((await pixels())===zero,'Zero flow still animates')
  assert(await evaluate("document.querySelector('.tank-diagnostics').textContent.includes('sin flujo')"),'Zero flow label missing')
  await evaluate('window.finalFixture.app.setVisual({inlet:null,outlet:null})');await delay(150)
  assert(await evaluate("document.querySelector('.tank-diagnostics').textContent.includes('Sin lectura de caudal')"),'Absent flow confused with zero')
  await evaluate('window.finalFixture.app.setVisual({inlet:20,outlet:10,running:false})');await delay(250)
  const paused=await pixels();await delay(300);assert((await pixels())===paused,'Paused flow still animates')
  await evaluate('window.finalFixture.app.setVisual({critical:true,offline:true})');await delay(150)
  assert(await evaluate("document.querySelector('.tank-diagnostics').textContent.includes('Condición crítica') && document.querySelector('.tank-diagnostics').textContent.includes('Sin comunicación')"),'Server diagnosis not shown')
  // Simulate context loss on our synthetic instance; real device camera is never used.
  await evaluate(`document.querySelector('${canvas}').dispatchEvent(new Event('webglcontextlost',{cancelable:true}))`)
  await until(()=>evaluate(`document.querySelectorAll('${canvas}').length===0`),'Graphics resources not released after context loss')
  assert(await evaluate("window.finalFixture.streams.every(s=>s.getTracks().every(t=>t.readyState==='ended'))"),'Camera remained active after graphics failure')
  await evaluate('clearInterval(window.finalFixture.timer)')
  assert.equal(errors.length,0)
  console.log(`Edge ${augmented?'AR':'3D'}: animated flow, zero, absent, pause, reduced motion, critical/offline and graphics-failure cleanup passed. Synthetic only.`)
})

import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { withBrowser } from './browser-session.mjs'
const root=resolve('.').replaceAll('\\','/')
const labels={level:'Sensor de nivel',inlet:'Sensor de caudal de entrada',outlet:'Sensor de caudal de salida'}
for(const augmented of [false,true]) await withBrowser('http://127.0.0.1:5184/',async({evaluate,call,until,delay,errors,requests})=>{
  await until(()=>evaluate("document.querySelector('h1')?.textContent.includes('ArUco')"),'Test server unavailable')
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false})
  await evaluate(`(async()=>{
    const {mountScanner}=await import('/@fs/${root}/labs/aruco/scannerFixture.tsx');
    const {sensorPoint}=await import('/@fs/${root}/labs/aruco/sensorProjection.ts');window.sensorPoint=sensorPoint;
    const {markerImage}=await import('/@fs/${root}/labs/aruco/fixtures.ts');
    const canvas=document.createElement('canvas');canvas.width=640;canvas.height=480;const ctx=canvas.getContext('2d');window.sensorFixture={id:0,streams:[]};
    const draw=()=>{const image=markerImage(window.sensorFixture.id);ctx.putImageData(new ImageData(image.data,640,480),0,0)};draw();
    navigator.mediaDevices.getUserMedia=async()=>{const stream=canvas.captureStream(30);window.sensorFixture.streams.push(stream);return stream};
    window.sensorFixture.timer=setInterval(draw,40);window.sensorFixture.app=mountScanner(${!augmented});
  })()`)
  const canvas=augmented?'.scanner-model':'.viewer-stage canvas'
  await until(()=>evaluate("document.querySelector('dialog')?.open"),'Modal unavailable')
  if(augmented){await evaluate("[...document.querySelectorAll('dialog button')].find(b=>b.textContent==='Activar cámara').click()");await until(()=>evaluate("document.querySelector('.scanner-model')?.dataset.tracked==='true'"),'AR fixture not tracked')}
  else await until(()=>evaluate("document.querySelector('.viewer-stage canvas')?.dataset.rendered==='true'"),'Model unavailable')
  async function click(role,touch=false,drag=false){
    await evaluate(`document.querySelector('${canvas}').scrollIntoView({block:'center'})`);await delay(80)
    const point=await evaluate(`(()=>{const p=window.sensorPoint('${role}',${augmented},window.sensorFixture.id);const r=document.querySelector('${canvas}').getBoundingClientRect();return{x:r.x+p.x*r.width,y:r.y+p.y*r.height}})()`)
    if(touch){await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await call('Emulation.setTouchEmulationEnabled',{enabled:false})}
    else {await call('Input.dispatchMouseEvent',{type:'mouseMoved',...point});await call('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',buttons:1,clickCount:1});if(drag)await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:point.x+35,y:point.y+15,button:'left',buttons:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:point.x+(drag?35:0),y:point.y+(drag?15:0),button:'left',buttons:0,clickCount:1})}
  }
  for(const role of ['level','inlet','outlet']){
    await click(role)
    await until(()=>evaluate(`document.querySelector('.sensor-inspector h4')?.textContent==='${role} 0'`),`Real raycast did not select ${role} (${augmented?'AR':'3D'})`)
  }
  await evaluate("document.querySelector('.sensor-inspector button:last-of-type').focus()")
  await evaluate("[...document.querySelectorAll('.sensor-inspector button')].find(b=>b.textContent==='Deseleccionar sensor').click()")
  await click('level',true)
  await until(()=>evaluate("document.querySelector('.sensor-inspector h4')?.textContent==='level 0'"),'Touch did not select sensor')
  await evaluate("[...document.querySelectorAll('.sensor-inspector button')].find(b=>b.textContent==='Deseleccionar sensor').click()")
  await click('level',false,true)
  assert(await evaluate("document.querySelector('.sensor-inspector h4')===null"),'Drag selected a sensor')
  if(!augmented)await evaluate("[...document.querySelectorAll('dialog button')].find(b=>b.textContent==='Restablecer perspectiva').click()")
  await evaluate(`document.querySelector('.sensor-inspector button').focus()`)
  await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9})
  assert.equal(await evaluate('document.activeElement.textContent'),labels.inlet)
  await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:'\r',unmodifiedText:'\r'});await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13})
  await until(()=>evaluate("document.querySelector('.sensor-inspector h4')?.textContent==='inlet 0'"),'Keyboard selection failed')
  await call('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space',windowsVirtualKeyCode:32,text:' ',unmodifiedText:' '});await call('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32})
  await until(()=>evaluate("document.querySelector('.sensor-inspector h4')===null"),'Space did not deselect the focused sensor')
  await evaluate(`window.sensorFixture.app.updateLevel(0);[...document.querySelectorAll('.sensor-inspector button')].find(b=>b.textContent==='${labels.level}').click()`)
  await until(()=>evaluate("[...document.querySelectorAll('.sensor-inspector dd')].some(n=>n.textContent==='0')"),'Zero was treated as absent')
  await evaluate('window.sensorFixture.app.updateLevel(null)')
  await until(()=>evaluate("document.querySelector('.sensor-inspector').textContent.includes('Sin lectura disponible')"),'Absent reading missing')
  if(augmented){
    await evaluate('window.sensorFixture.id=1');await until(()=>evaluate("document.querySelector('.scanner-model').dataset.tankId?.endsWith('002')"),'Marker switch missing')
    assert(await evaluate("document.querySelector('.sensor-inspector h4')===null"),'Previous tank sensor persisted')
    await evaluate("document.querySelector('.sensor-inspector button').click();window.sensorFixture.id=null")
    await until(()=>evaluate("document.querySelector('.sensor-inspector h4')===null && document.querySelector('.sensor-inspector button').disabled"),'Selection persisted on loss')
  }
  for(const width of [1440,768,390,360]){await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});for(const theme of ['light','dark']){await evaluate(`document.documentElement.dataset.theme='${theme}'`);await delay(60);assert(await evaluate("document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth+1"),`Overflow ${width}/${theme}`)}}
  await evaluate(`[...document.querySelectorAll('dialog button')].find(b=>b.textContent==='${augmented?'Cerrar escáner':'Cerrar'}').click();clearInterval(window.sensorFixture.timer)`)
  assert(await evaluate("window.sensorFixture.streams.every(s=>s.getTracks().every(t=>t.readyState==='ended'))"),'Camera track leaked')
  assert.equal(await evaluate(`document.querySelectorAll('${canvas}').length`),0)
  assert.equal(errors.length,0);assert(!requests.some(url=>/^https?:/.test(url)&&new URL(url).origin!=='http://127.0.0.1:5184'),'External request')
  console.log(`Edge ${augmented?'ArUco':'3D'}: real raycasting 3 sensors, touch, drag rejection, keyboard, zero/absent, themes/widths and cleanup passed; synthetic data/camera only.`)
})

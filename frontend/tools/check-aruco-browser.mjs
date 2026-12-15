import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { withBrowser } from './browser-session.mjs'

const endpoint = process.argv[2] || 'http://127.0.0.1:5184/'
const root = resolve('.').replaceAll('\\', '/')
const moduleUrl = name => `/@fs/${root}/${name}`
await withBrowser(endpoint, async ({ evaluate, call, until, delay, errors, requests }) => {
  await until(() => evaluate("document.querySelector('h1')?.textContent.includes('ArUco')"), 'Laboratory did not load')
  // Pure synthetic images and canvas stream: never asks for a physical device.
  const report = await evaluate(`(async () => {
    const {createDetector, estimatePose} = await import(${JSON.stringify(moduleUrl('labs/aruco/detector.ts'))});
    const {markerImage} = await import(${JSON.stringify(moduleUrl('labs/aruco/fixtures.ts'))});
    const detector=createDetector(); const cases=[];
    for(const id of [0,1,2,0,2,1]) cases.push({case:'fixed-border substitution',expected:id,ids:detector.detect(markerImage(id)).map(m=>m.id)});
    for(const angle of [0,15,90,180,270]) cases.push({case:'rotation '+angle,expected:1,ids:detector.detect(markerImage(1,{angle})).map(m=>m.id)});
    for(const size of [80,140,280]) cases.push({case:'size '+size,expected:2,ids:detector.detect(markerImage(2,{size})).map(m=>m.id)});
    for(const occlusion of [.05,.15,.35]) cases.push({case:'occlusion '+occlusion,expected:2,ids:detector.detect(markerImage(2,{occlusion})).map(m=>m.id)});
    for(const [name,image] of [['white',markerImage(null)],['wrong-pattern',markerImage(0,{wrong:true})],['tilt',markerImage(0,{shear:.4})],['dim',markerImage(1,{dark:30,light:150})]]) cases.push({case:name,ids:detector.detect(image).map(m=>m.id)});
    const input=markerImage(0), times=[];for(let i=0;i<5;i++)detector.detect(input);
    for(let i=0;i<50;i++){const t=performance.now(); detector.detect(input); times.push(performance.now()-t)}
    times.sort((a,b)=>a-b);
    const canvas=document.createElement('canvas');canvas.width=640;canvas.height=480;const context=canvas.getContext('2d');
    window.arucoFixture={canvas,context,markerImage,streams:[]};
    navigator.mediaDevices.getUserMedia=async()=>{context.putImageData(new ImageData(markerImage(0).data,640,480),0,0);const stream=canvas.captureStream(30); window.arucoFixture.streams.push(stream);return stream};
    window.arucoFixture.timer=setInterval(()=>{ const f=window.arucoFixture; const image=f.markerImage(f.id===undefined?0:f.id);f.context.putImageData(new ImageData(image.data,640,480),0,0)},40);
    return {cases,processing:{width:640,height:480,warmup:5,samples:50,p50Ms:times[25],p95Ms:times[47]},pose:estimatePose(detector.detect(input)[0],640,480)};
  })()`)
  console.log(JSON.stringify(report, null, 2))
  for (let cycle = 0; cycle < 3; cycle++) {
    await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Activar cámara').click()")
    await until(() => evaluate("document.querySelector('dd')?.textContent==='0'"), 'ID 0 not recognized in the live synthetic stream')
    for (const id of [1, 2]) {
      await evaluate(`window.arucoFixture.id=${id}`)
      await until(() => evaluate(`document.querySelector('dd')?.textContent==='${id}'`), 'Direct replacement did not update identity')
    }
    await evaluate('window.arucoFixture.id=null')
    await until(() => evaluate("document.querySelector('dd')?.textContent==='Ninguno'"), 'Lost marker identity persisted')
    await evaluate('window.arucoFixture.id=0')
    await until(() => evaluate("document.querySelector('dd')?.textContent==='0'"), 'Marker did not recover')
    await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Detener cámara').click()")
    assert(await evaluate("window.arucoFixture.streams.every(s=>s.getTracks().every(t=>t.readyState==='ended'))"), 'Track leaked')
  }
  for (const width of [1440, 768, 390, 360]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false })
    await delay(100)
    assert(await evaluate('document.documentElement.scrollWidth<=innerWidth'), `Overflow at ${width}`)
  }
  await evaluate('clearInterval(window.arucoFixture.timer)')
  assert.equal(errors.length, 0, 'Uncaught browser exceptions')
  assert(!requests.some(url => /^https?:/.test(url) && new URL(url).origin !== new URL(endpoint).origin), 'External image or data request')
  console.log('Edge: camera synthetic lifecycle x3, direct IDs, loss/recovery, four widths, no external requests. Physical camera NOT tested.')
})

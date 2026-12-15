import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { withBrowser } from './browser-session.mjs'
const root = resolve('.').replaceAll('\\', '/')
const moduleUrl = name => `/@fs/${root}/${name}`
await withBrowser('http://127.0.0.1:5185/', async ({ evaluate }) => {
  const report = await evaluate(`(async()=>{
    const {THREEx}=await import(${JSON.stringify(moduleUrl('node_modules/@ar-js-org/ar.js-threejs/dist/ar.mjs'))});
    const {createDetector}=await import(${JSON.stringify(moduleUrl('labs/aruco/detector.ts'))});
    const {markerImage}=await import(${JSON.stringify(moduleUrl('labs/aruco/fixtures.ts'))});
    const context=new THREEx.ArToolkitContext({cameraParametersUrl:'/ar-assets/camera_para.dat',detectionMode:'mono',canvasWidth:640,canvasHeight:480,maxDetectionRate:30});
    await new Promise(resolve=>context.init(resolve));
    const controller=context.arController, pattern=await controller.loadMarker('/ar-assets/aquasmart.patt'); controller.trackPatternMarkerId(pattern,1);
    const canvas=document.createElement('canvas');canvas.width=640;canvas.height=480;const drawing=canvas.getContext('2d');
    const images={};for(const name of ['aquasmart','hiro']){const image=new Image();image.src='/ar-assets/'+name+'.svg';await image.decode();images[name]=image}
    function draw(name){drawing.fillStyle='white';drawing.fillRect(0,0,640,480);if(name)drawing.drawImage(images[name],170,90,300,300)}
    let seen=[];controller.addEventListener('getMarker',event=>seen.push({id:event.data.marker.idPatt,confidence:event.data.marker.cfPatt,type:event.data.type}));
    function sample(name){draw(name);const frames=[];for(let i=0;i<5;i++){seen=[];controller.process(canvas);frames.push(seen)}return frames}
    const history={coldHiro:sample('hiro'),warmSelected:sample('aquasmart'),directHiro:sample('hiro'),blank:sample(null),hiroAfterBlank:sample('hiro')};
    function bench(run){for(let i=0;i<5;i++)run();const times=[];for(let i=0;i<50;i++){const t=performance.now();run();times.push(performance.now()-t)}times.sort((a,b)=>a-b);return {p50Ms:times[25],p95Ms:times[47],samples:50,warmup:5}}
    draw('aquasmart');const arjs=bench(()=>{seen=[];controller.process(canvas)});
    const detector=createDetector(),image=markerImage(0);const aruco=bench(()=>detector.detect(image));
    controller.dispose();return {conditions:'Same Edge process, 640x480, 240px black outer square, front-facing high-contrast, native detection only; different dictionaries/patterns; no capture/render/pose',history,arjs,aruco};
  })()`)
  console.log(JSON.stringify(report, null, 2))
  assert(!report.history.directHiro.flat().some(marker => marker.id === 0 && marker.confidence >= .6), 'AR.js false positive persists on direct fixed-border substitution; criterion intentionally unchanged')
})

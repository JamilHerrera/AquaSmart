import { resolve } from 'node:path'
import { withBrowser } from './browser-session.mjs'
const root = resolve('.').replaceAll('\\', '/')
await withBrowser('http://127.0.0.1:5184/', async ({ evaluate }) => {
  console.log(JSON.stringify(await evaluate(`(async()=>{
    const {default:lib}=await import('/@fs/${root}/node_modules/js-aruco2/src/aruco.js');
    const {markerImage}=await import('/@fs/${root}/labs/aruco/fixtures.ts');
    const detector=new lib.AR.Detector({dictionaryName:'ARUCO_MIP_36h12',maxHammingDistance:0});
    const image=markerImage(1,{angle:270});const markers=detector.detect(image);
    return {markers,candidates:detector.candidates};
  })()`), null, 2))
})

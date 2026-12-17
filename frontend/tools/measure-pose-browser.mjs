import {resolve} from 'node:path'
import {withBrowser} from './browser-session.mjs'
const root=resolve('.').replaceAll('\\','/')
await withBrowser('http://127.0.0.1:5184/',async({evaluate})=>{
  console.log(await evaluate(`(async()=>{
    const {Matrix4,Vector3}=await import('/@fs/${root}/labs/aruco/benchmarkScene.ts');
    const {PoseSmoother}=await import('/@fs/${root}/src/ar/aruco/poseSmoother.ts');
    const smoother=new PoseSmoother(),matrix=new Matrix4(),point=new Vector3();smoother.sample(matrix.makeTranslation(0,0,-3),0);
    let raw=0,filtered=0;for(let i=1;i<=60;i++){const x=i%2?.04:-.04;raw+=x*x;point.setFromMatrixPosition(smoother.sample(matrix.makeTranslation(x,0,-3),i*33));filtered+=point.x*point.x}
    return {kind:'Deterministic alternating synthetic position, not physical marker tracking',samples:60,intervalMs:33,timeConstantMs:45,rawRmsMarkerUnits:Math.sqrt(raw/60),filteredRmsMarkerUnits:Math.sqrt(filtered/60)};
  })()`))
})

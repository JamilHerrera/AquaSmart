import { resolve } from 'node:path'
import { withBrowser } from './browser-session.mjs'
const root = resolve('.').replaceAll('\\','/')
await withBrowser('http://127.0.0.1:5184/', async ({evaluate}) => {
  console.log(JSON.stringify(await evaluate(`(async()=>{
    const {createTank,disposeTank,setTankLevel}=await import('/@fs/${root}/src/ar/tankScene.ts');
    const {Scene,PerspectiveCamera,WebGLRenderer,HemisphereLight,DirectionalLight,Raycaster,Vector2,Vector3}=await import('/@fs/${root}/labs/aruco/benchmarkScene.ts');
    const renderer=new WebGLRenderer({alpha:true,antialias:false,powerPreference:'low-power'});renderer.setPixelRatio(1);renderer.setSize(640,480);document.body.append(renderer.domElement);
    const scene=new Scene(),camera=new PerspectiveCamera(45,4/3,.01,100);camera.position.set(1.7,1.3,2.3);camera.lookAt(0,.4,0);
    scene.add(new HemisphereLight(0xeaf5ff,0x52616b,2));const light=new DirectionalLight(0xffffff,3);light.position.set(2,4,3);scene.add(light);
    const model=createTank(true);const {createFlowVisual}=await import('/@fs/${root}/src/ar/flowVisual.ts');const flow=createFlowVisual(model);flow.step(.016,[12,32],false);setTankLevel(model,65);scene.add(model);
    const geometries=new Set(),materials=new Set();let meshes=0;
    model.traverse(o=>{if(o.isMesh){meshes++;geometries.add(o.geometry);(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>materials.add(m))}});
    for(let i=0;i<10;i++){renderer.render(scene,camera);renderer.getContext().finish()}
    const times=[];for(let i=0;i<120;i++){const start=performance.now();flow.step(.016,[12,32],false);renderer.render(scene,camera);renderer.getContext().finish();times.push(performance.now()-start)}times.sort((a,b)=>a-b);
    const result={width:640,height:480,pixelRatio:1,warmup:10,samples:120,meshes,geometries:geometries.size,materials:materials.size,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,p50Ms:times[60],p95Ms:times[114],timing:'CPU render plus synchronous gl.finish; one headless Edge run, not physical camera FPS'};
    const {pickSensor}=await import('/@fs/${root}/src/ar/sensorInteraction.ts');const {highlightSensor}=await import('/@fs/${root}/src/ar/modelSensors.ts');
    camera.updateWorldMatrix(true,false);const projected=model.getObjectByName('level-sensor').getWorldPosition(new Vector3()).project(camera);const point=new Vector2(projected.x,projected.y),ray=new Raycaster(),selectionTimes=[];
    for(let i=0;i<130;i++){const start=performance.now();const role=pickSensor(model,camera,point,ray);highlightSensor(model,i%2?role:null);if(i>=10)selectionTimes.push(performance.now()-start)}selectionTimes.sort((a,b)=>a-b);
    result.selection={samples:120,p50Ms:selectionTimes[60],p95Ms:selectionTimes[114],timing:'CPU raycast and highlight only, on released click; not per frame'};
    disposeTank(model);scene.remove(model);renderer.render(scene,camera);result.geometriesAfterDispose=renderer.info.memory.geometries;
    renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();return result;
  })()`),null,2))
})

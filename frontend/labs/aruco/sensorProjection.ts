// Synthetic test coordinates only; not imported by the production application.
import { Group, Matrix4, PerspectiveCamera, Vector3 } from 'three'
import { createTank, disposeTank } from '../../src/ar/tankScene'
import { sensorDefinitions, type SensorRole } from '../../src/ar/sensorRoles'
import { createDetector } from '../../src/ar/aruco/detector'
import { safePose } from '../../src/ar/aruco/pose'
import { markerImage } from './fixtures'
export function sensorPoint(role: SensorRole, augmented: boolean, id=0) {
  const model=createTank(true),camera=new PerspectiveCamera(45,4/3,.01,100)
  if (augmented) {
    const marker=createDetector().detect(markerImage(id))[0],pose=safePose(marker,640,480)!
    const r=pose.rotation,t=pose.translation,anchor=new Group()
    anchor.matrixAutoUpdate=false
    anchor.matrix.copy(new Matrix4().set(r[0][0],r[0][1],-r[0][2],t[0],r[1][0],r[1][1],-r[1][2],t[1],-r[2][0],-r[2][1],r[2][2],-t[2],0,0,0,1))
    anchor.matrixWorldNeedsUpdate=true
    model.rotation.x=Math.PI/2;model.scale.setScalar(.6);anchor.add(model);anchor.updateWorldMatrix(true,true)
    camera.fov=2*Math.atan(480/(2*640))*180/Math.PI;camera.updateProjectionMatrix()
  } else {camera.position.set(1.7,1.3,2.3);camera.lookAt(0,.4,0)}
  camera.updateWorldMatrix(true,false);model.updateWorldMatrix(true,true)
  const point=model.getObjectByName(sensorDefinitions[role].group)!.getWorldPosition(new Vector3()).project(camera)
  disposeTank(model)
  return {x:(point.x+1)/2,y:(1-point.y)/2}
}

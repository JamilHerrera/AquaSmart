import { Camera, Group, Mesh, Object3D, Raycaster, Vector2 } from 'three'
import { highlightSensor } from './modelSensors'
import { sensorDefinitions, sensorRoles, type SensorRole } from './sensorRoles'

function roleOf(object: Object3D, model: Group): SensorRole | null {
  for (let current: Object3D | null = object; current && current !== model; current = current.parent) {
    const role = sensorRoles.find(role => sensorDefinitions[role].group === current!.name)
    if (role) return role
  }
  return null
}
function visible(object: Object3D) {
  for (let current: Object3D | null = object; current; current = current.parent) if (!current.visible) return false
  return true
}
export function pickSensor(model: Group, camera: Camera, point: Vector2, ray = new Raycaster()): SensorRole | null {
  model.updateWorldMatrix(true,true);camera.updateWorldMatrix(true,false)
  ray.setFromCamera(point,camera)
  for (const hit of ray.intersectObject(model,true)) {
    if (!visible(hit.object)) continue
    const role = roleOf(hit.object,model)
    if (role) return role
    if (hit.object instanceof Mesh) {
      const surfaces = Array.isArray(hit.object.material) ? hit.object.material : [hit.object.material]
      if (surfaces.some(material => material.visible && (!material.transparent || material.opacity >= 1))) return null
    }
  }
  return null
}

/** Only released taps/clicks raycast; dragging, pinching and changing AR identity cancel. */
export function createSensorInteraction(model: Group, camera: Camera, element: HTMLElement,
  onSelect: (role: SensorRole | null) => void, identity: () => string | null = () => 'model') {
  const ray = new Raycaster(), point = new Vector2()
  let selected: SensorRole | null = null, disposed = false
  let pending: { id: number; x: number; y: number; identity: string; moved: boolean } | null = null
  function select(role: SensorRole | null) {
    if (disposed) return
    const next = identity() ? role : null
    if (selected === next) return
    selected = next;highlightSensor(model,next);onSelect(next)
  }
  function down(event: PointerEvent) {
    const key = identity()
    pending = event.button === 0 && event.isPrimary !== false && key ? {id:event.pointerId,x:event.clientX,y:event.clientY,identity:key,moved:false} : null
  }
  function move(event: PointerEvent) {
    if (pending && event.pointerId === pending.id && Math.hypot(event.clientX-pending.x,event.clientY-pending.y)>6) pending.moved=true
  }
  function cancel() { pending=null }
  function up(event: PointerEvent) {
    const start=pending;pending=null
    if (!start || start.id !== event.pointerId || start.moved || start.identity !== identity()
      || Math.hypot(event.clientX-start.x,event.clientY-start.y)>6) return
    const rectangle=element.getBoundingClientRect()
    if (!rectangle.width || !rectangle.height || event.clientX<rectangle.left || event.clientX>rectangle.right || event.clientY<rectangle.top || event.clientY>rectangle.bottom) return
    point.set((event.clientX-rectangle.left)/rectangle.width*2-1,1-(event.clientY-rectangle.top)/rectangle.height*2)
    const role=pickSensor(model,camera,point,ray)
    let target=role
    if(!target){
      const candidates=new Set<SensorRole>(),centerX=point.x,centerY=point.y,radius=event.pointerType==='touch'?14:10
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[.7,.7],[.7,-.7],[-.7,.7],[-.7,-.7]]){
        point.set(centerX+dx*radius*2/rectangle.width,centerY+dy*radius*2/rectangle.height)
        if(Math.abs(point.x)>1 || Math.abs(point.y)>1)continue
        const nearby=pickSensor(model,camera,point,ray);if(nearby)candidates.add(nearby)
      }
      if(candidates.size===1)target=[...candidates][0]
    }
    select(target === selected ? null : target)
  }
  // Capture phase runs before OrbitControls releases pointer capture on pointerup.
  element.addEventListener('pointerdown',down,true);element.addEventListener('pointermove',move,true);element.addEventListener('pointerup',up,true)
  element.addEventListener('pointercancel',cancel);element.addEventListener('lostpointercapture',cancel);element.addEventListener('pointerleave',cancel)
  return {select,dispose() {
    if (disposed) return
    element.removeEventListener('pointerdown',down,true);element.removeEventListener('pointermove',move,true);element.removeEventListener('pointerup',up,true)
    element.removeEventListener('pointercancel',cancel);element.removeEventListener('lostpointercapture',cancel);element.removeEventListener('pointerleave',cancel)
    pending=null;highlightSensor(model,null);disposed=true
  }}
}

import { afterEach, expect, it, vi } from 'vitest'
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, Vector2, Vector3 } from 'three'
import { createTank, disposeTank, setTankViewMode } from './tankScene'
import { createSensorInteraction, pickSensor } from './sensorInteraction'
import { sensorDefinitions, sensorRoles } from './sensorRoles'
import { highlightSensor } from './modelSensors'
afterEach(()=>vi.restoreAllMocks())
function setup(role: typeof sensorRoles[number] = 'level') {
  const model=createTank(true), target=model.getObjectByName(sensorDefinitions[role].group)!
  const position=target.getWorldPosition(new Vector3()), camera=new PerspectiveCamera(45,1,.01,100)
  camera.position.copy(position).add(new Vector3(0,0,3));camera.lookAt(position);camera.updateProjectionMatrix()
  const element=document.createElement('canvas')
  element.getBoundingClientRect=()=>({left:0,top:0,right:200,bottom:200,width:200,height:200,x:0,y:0,toJSON(){}})
  return {model,camera,element}
}
function pointer(element: HTMLElement,type: string,values: object={}) {
  const event=new Event(type,{bubbles:true});Object.assign(event,{pointerId:1,clientX:100,clientY:100,button:0,isPrimary:true,pointerType:'mouse'},values);element.dispatchEvent(event)
}
it.each(sensorRoles)('raycasts the real %s sensor geometry',role=>{
  const {model,camera}=setup(role)
  expect(pickSensor(model,camera,new Vector2(0,0))).toBe(role);disposeTank(model)
})
it.each(['mouse','touch'])('selects and deselects a released %s without changing GPU resources',pointerType=>{
  const {model,camera,element}=setup(),selected=vi.fn(),interaction=createSensorInteraction(model,camera,element,selected)
  const geometry=(model.getObjectByName('level-sensor-housing') as Mesh).geometry
  pointer(element,'pointerdown',{pointerType});pointer(element,'pointerup',{pointerType})
  expect(selected).toHaveBeenLastCalledWith('level');expect(model.userData.selectedSensor).toBe('level')
  pointer(element,'pointerdown',{pointerType});pointer(element,'pointerup',{pointerType})
  expect(selected).toHaveBeenLastCalledWith(null)
  expect((model.getObjectByName('level-sensor-housing') as Mesh).geometry).toBe(geometry)
  interaction.dispose();disposeTank(model)
})
it('does not select after drag, cancelled touch, secondary pointer or changed tank identity',()=>{
  const {model,camera,element}=setup(),selected=vi.fn();let identity='tank-a'
  const interaction=createSensorInteraction(model,camera,element,selected,()=>identity)
  pointer(element,'pointerdown');pointer(element,'pointermove',{clientX:130});pointer(element,'pointerup')
  pointer(element,'pointerdown');pointer(element,'pointercancel');pointer(element,'pointerup')
  pointer(element,'pointerdown');pointer(element,'pointerdown',{pointerId:2,isPrimary:false});pointer(element,'pointerup')
  pointer(element,'pointerdown');identity='tank-b';pointer(element,'pointerup')
  expect(selected).not.toHaveBeenCalled();interaction.dispose();disposeTank(model)
})
it('clears visual selection and listeners on idempotent disposal',()=>{
  const {model,camera,element}=setup(),selected=vi.fn(),interaction=createSensorInteraction(model,camera,element,selected)
  interaction.select('level');interaction.dispose();interaction.dispose();selected.mockClear()
  pointer(element,'pointerdown');pointer(element,'pointerup');interaction.select('inlet')
  expect(selected).not.toHaveBeenCalled();expect(model.userData.selectedSensor).toBeNull();disposeTank(model)
})
it('accepts a nearby small sensor only when the neighborhood identifies one role',()=>{
  const {model,camera,element}=setup(),selected=vi.fn(),interaction=createSensorInteraction(model,camera,element,selected)
  pointer(element,'pointerdown',{clientX:109});pointer(element,'pointerup',{clientX:109})
  expect(selected).toHaveBeenLastCalledWith('level');interaction.dispose();disposeTank(model)
})
it('preserves selection through visual mode changes and restores other sensors',()=>{
  const {model}=setup(),geometry=(model.getObjectByName('level-sensor-housing') as Mesh).geometry
  highlightSensor(model,'level');setTankViewMode(model,'sensors')
  const surface=(model.getObjectByName('level-sensor-housing') as Mesh).material as MeshStandardMaterial
  expect(surface.emissiveIntensity).toBe(.8)
  highlightSensor(model,'outlet');expect(surface.emissiveIntensity).toBe(.5)
  highlightSensor(model,null);setTankViewMode(model,'transparent');expect(surface.emissiveIntensity).toBe(0)
  expect((model.getObjectByName('level-sensor-housing') as Mesh).geometry).toBe(geometry);disposeTank(model)
})
it('respects opaque occlusion but allows picking through transparent structure',()=>{
  const {model,camera}=setup(),position=model.getObjectByName('level-sensor')!.position.clone()
  const material=new MeshBasicMaterial(),block=new Mesh(new BoxGeometry(.3,.3,.1),material)
  block.position.copy(position).add(new Vector3(0,0,.3));model.add(block)
  expect(pickSensor(model,camera,new Vector2(0,0))).toBeNull()
  material.transparent=true;material.opacity=.2
  expect(pickSensor(model,camera,new Vector2(0,0))).toBe('level');disposeTank(model)
})
it('uses a newly applied custom AR pose before the next rendering frame',()=>{
  const model=createTank(true),anchor=new Group(),camera=new PerspectiveCamera(45,4/3,.01,100)
  model.rotation.x=Math.PI/2;model.scale.setScalar(.6);anchor.add(model);anchor.matrixAutoUpdate=false
  for(const x of [-.1,.3]){
    anchor.matrix.makeTranslation(x,.2,-3);anchor.matrixWorldNeedsUpdate=true
    const expected=new Vector3(x-.072,.2,-3+.624).project(camera)
    expect(pickSensor(model,camera,new Vector2(expected.x,expected.y))).toBe('level')
  }
  disposeTank(model)
})

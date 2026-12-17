import { expect, it } from 'vitest'
import { Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from 'three'
import { createTank,disposeTank,setTankViewMode } from './tankScene'
import { createFlowVisual,flowSpeed } from './flowVisual'
import { applyTelemetry } from './modelTelemetry'
import type { TankTelemetry } from './tankTelemetry'
import { PoseSmoother } from './aruco/poseSmoother'
it('bounds illustrative speed and stops at zero or absent readings',()=>{
  expect(flowSpeed(null)).toBe(0);expect(flowSpeed(0)).toBe(0);expect(flowSpeed(10000)).toBe(flowSpeed(40));expect(flowSpeed(12)).toBeLessThan(flowSpeed(32))
  const model=createTank(true),flow=createFlowVisual(model)
  flow.step(.05,[12,32],false)
  const inlet=model.getObjectByName('inlet-flow')!,outlet=model.getObjectByName('outlet-flow')!
  const before=inlet.userData.phase;expect(before).toBeGreaterThan(0);expect(outlet.userData.phase).toBeGreaterThan(before)
  flow.step(.05,[0,null],false);expect(inlet.userData.phase).toBe(before);expect(inlet.userData.flow).toBe(0);expect(outlet.userData.flow).toBeNull()
  const paused=outlet.userData.phase;flow.step(.05,[20,20],true);expect(outlet.userData.phase).toBe(paused)
  disposeTank(model)
})
it('keeps visual alerts when changing modes without creating materials',()=>{
  const model=createTank(true),flow=createFlowVisual(model)
  const telemetry: TankTelemetry={level:{value:12,state:'critical',messages:['backend']},inlet:{value:0,state:'normal',messages:[]},outlet:{value:null,state:'offline',messages:['Sin comunicación']}}
  const material=(model.getObjectByName('level-sensor-housing') as Mesh).material as MeshStandardMaterial
  applyTelemetry(model,telemetry);expect(material.userData.visualState).toBe('critical')
  setTankViewMode(model,'sensors');expect(material.color.getHex()).toBe(0xd46a6a)
  expect((model.getObjectByName('water') as Mesh).material).toBeTruthy();flow.step(0,[0,null],true)
  disposeTank(model)
})
it('reduces alternating pose noise and converges quickly without retaining a lost pose',()=>{
  const smoother=new PoseSmoother(),target=new Matrix4(),position=new Vector3()
  smoother.sample(target.makeTranslation(0,0,-3),0)
  const values=[]
  for(let i=1;i<=12;i++){position.setFromMatrixPosition(smoother.sample(target.makeTranslation(i%2?.04:-.04,0,-3),i*33));values.push(position.x)}
  expect(Math.max(...values)-Math.min(...values)).toBeLessThan(.08)
  for(let i=13;i<=18;i++)smoother.sample(target.makeTranslation(.2,0,-3),i*33)
  position.setFromMatrixPosition(smoother.sample(target,19*33));expect(position.x).toBeCloseTo(.2,2)
  smoother.reset();position.setFromMatrixPosition(smoother.sample(target.makeTranslation(1,0,-3),700));expect(position.x).toBe(1)
  position.setFromMatrixPosition(smoother.sample(target.makeTranslation(1.1,0,-3),733,true));expect(position.x).toBe(1.1)
})
it('smooths orientation with a quaternion and snaps when reduced motion is requested',()=>{
  const smoother=new PoseSmoother(),target=new Matrix4(),rotation=new Quaternion(),scale=new Vector3(),position=new Vector3()
  smoother.sample(target.makeTranslation(0,0,-3),0)
  target.makeRotationY(.3);target.setPosition(0,0,-3)
  smoother.sample(target,33).decompose(position,rotation,scale)
  expect(rotation.angleTo(new Quaternion())).toBeGreaterThan(0)
  expect(rotation.angleTo(new Quaternion())).toBeLessThan(.3)
  smoother.sample(target,66,true).decompose(position,rotation,scale)
  expect(rotation.angleTo(new Quaternion().setFromRotationMatrix(target))).toBeLessThan(1e-6)
})

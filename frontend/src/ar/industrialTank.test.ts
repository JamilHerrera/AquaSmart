import { expect, it, vi } from 'vitest'
import { InstancedMesh, Mesh, MeshStandardMaterial } from 'three'
import { createTank, disposeTank, setTankLevel, setTankViewMode } from './tankScene'
it('provides industrial structure, inspection, connections, valves and all three sensors', () => {
  const tank=createTank(true)
  for (const name of ['shell','top-lid','inspection-hatch','hatch-handle','base','support','anchor-plate','inlet','outlet','inlet-elbow','outlet-elbow','inlet-flange','outlet-flange','inlet-valve','outlet-valve','level-sensor','inlet-sensor','outlet-sensor']) expect(tank.getObjectByName(name),name).toBeTruthy()
  expect(tank.getObjectByName('fasteners')).toBeInstanceOf(InstancedMesh)
  disposeTank(tank)
})
it.each([0,15,50,65,100,null])('preserves the exact visual water level %s', level => {
  const tank=createTank(true), water=tank.getObjectByName('water') as Mesh
  setTankLevel(tank,level)
  expect(water.visible).toBe(level!==null && level>0)
  expect(water.scale.y).toBe((level??0)/100)
  expect(water.position.y).toBeCloseTo(.9*(level??0)/100/2)
  expect(water.userData.level).toBe(level)
  disposeTank(tank)
})
it('switches modes without recreating resources or modifying measurement data', () => {
  const tank=createTank(true), shell=tank.getObjectByName('shell') as Mesh
  const surface=shell.material as MeshStandardMaterial
  const water=tank.getObjectByName('water')!
  const sensor=(tank.getObjectByName('level-sensor-housing') as Mesh).material as MeshStandardMaterial
  setTankLevel(tank,65)
  setTankViewMode(tank,'exterior');expect(surface.opacity).toBe(1);expect(surface.depthWrite).toBe(true)
  setTankViewMode(tank,'transparent');expect(surface.opacity).toBe(.2);expect(surface.depthWrite).toBe(false)
  setTankViewMode(tank,'sensors');expect(surface.opacity).toBe(.07);expect(sensor.emissiveIntensity).toBe(.5)
  expect(water.userData.level).toBe(65);expect(water.scale.y).toBe(.65)
  expect((tank.getObjectByName('shell') as Mesh).material).toBe(surface)
  disposeTank(tank)
})
it('bounds geometry and releases shared GPU resources once, including instance buffers', () => {
  const tank=createTank(true), geometries=new Set<import('three').BufferGeometry>(),materials=new Set<import('three').Material>()
  let meshes=0,triangles=0
  tank.traverse(object=>{if(object instanceof Mesh){meshes++;geometries.add(object.geometry);(Array.isArray(object.material)?object.material:[object.material]).forEach(m=>materials.add(m));triangles+=(object.geometry.index?.count??object.geometry.getAttribute('position').count)/3*(object instanceof InstancedMesh?object.count:1)}})
  expect(meshes).toBeLessThanOrEqual(50);expect(triangles).toBeLessThan(4000);expect(geometries.size).toBeLessThan(25)
  const releases=[...geometries,...materials].map(resource=>vi.spyOn(resource,'dispose'))
  const instances=vi.spyOn(tank.getObjectByName('fasteners') as InstancedMesh,'dispose')
  disposeTank(tank);disposeTank(tank)
  releases.forEach(release=>expect(release).toHaveBeenCalledOnce());expect(instances).toHaveBeenCalledOnce()
})
it('keeps independent viewer resources alive when another instance is disposed', () => {
  const a=createTank(true),b=createTank(true)
  const first=a.getObjectByName('shell') as Mesh,second=b.getObjectByName('shell') as Mesh
  expect(first.geometry).not.toBe(second.geometry)
  const release=vi.spyOn(second.geometry,'dispose');disposeTank(a);expect(release).not.toHaveBeenCalled()
  disposeTank(b);expect(release).toHaveBeenCalledOnce()
})

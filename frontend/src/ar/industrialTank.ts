import { BoxGeometry, BufferGeometry, CylinderGeometry, DoubleSide, Group, InstancedMesh, Material, Matrix4, Mesh, MeshStandardMaterial, Object3D, TorusGeometry } from 'three'
import { highlightSensor } from './modelSensors'
import type { SensorRole } from './sensorRoles'

export type TankViewMode = 'exterior' | 'transparent' | 'sensors'
/** Per-instance caches: sharing inside one tank never invalidates another viewer. */
export function createIndustrialTank() {
  const tank = new Group(); tank.name = 'industrial-tank'; tank.userData.industrial = true
  const geometries = new Map<string, BufferGeometry>()
  function geometry(key: string, build: () => BufferGeometry) {
    if (!geometries.has(key)) geometries.set(key, build())
    return geometries.get(key)!
  }
  const cylinder = (radius: number, height: number, segments = 16, open = false) => geometry(`c:${radius}:${height}:${segments}:${open}`, () => new CylinderGeometry(radius,radius,height,segments,1,open))
  const box = (x: number,y: number,z: number) => geometry(`b:${x}:${y}:${z}`, () => new BoxGeometry(x,y,z))
  const torus = (radius: number,tube: number,arc = Math.PI * 2) => geometry(`t:${radius}:${tube}:${arc}`, () => new TorusGeometry(radius,tube,6,16,arc))
  const material = (color: number, role = 'structure', roughness = .48, metalness = .5) => {
    const value = new MeshStandardMaterial({color,roughness,metalness})
    value.userData.role = role
    value.userData.baseColor=color
    return value
  }
  const steel = material(0xabb9c2), graphite = material(0x48545e)
  const shell = material(0x9eafb9,'shell',.32,.65)
  const inlet = material(0x608aa0), outlet = material(0xa18a65)
  const sensorMaterials = [material(0x6ab6af,'sensor'),material(0x668fb1,'sensor'),material(0xc0a36e,'sensor')]
  const waterMaterial = material(0x368ac0,'water',.22,.05)
  const add = (name: string, shape: BufferGeometry, surface: Material, position: [number,number,number], parent: Group = tank) => {
    const mesh = new Mesh(shape,surface); mesh.name = name; mesh.position.set(...position); parent.add(mesh); return mesh
  }
  add('shell',cylinder(.45,.9,24,true),shell,[0,.45,0])
  shell.side = DoubleSide
  add('top-lid',cylinder(.46,.055,24),shell,[0,.925,0])
  add('inspection-hatch',cylinder(.14,.045),steel,[.16,.975,0])
  add('hatch-handle',box(.14,.035,.025),graphite,[.16,1.015,0])
  add('base',cylinder(.48,.055,24),steel,[0,-.025,0])
  const water = add('water',cylinder(.425,.9,24),waterMaterial,[0,.225,0]); water.scale.y = .5
  const bolts: Matrix4[] = [], transform = new Object3D()
  function bolt(x: number,y: number,z: number,side = false) {
    transform.position.set(x,y,z);transform.rotation.set(0,0,side ? Math.PI / 2 : 0);transform.updateMatrix();bolts.push(transform.matrix.clone())
  }
  for (const x of [-.3,.3]) for (const z of [-.3,.3]) {
    add('support',box(.065,.16,.065),graphite,[x,-.13,z])
    add('anchor-plate',box(.13,.025,.13),steel,[x,-.22,z])
    bolt(x-.035,-.2,z);bolt(x+.035,-.2,z)
  }
  for (const [role, sign, height, pipeMaterial, sensorMaterial] of [
    ['inlet',-1,.72,inlet,sensorMaterials[1]],['outlet',1,.16,outlet,sensorMaterials[2]],
  ] as const) {
    const pipe = add(role,cylinder(.042,.45),pipeMaterial,[sign*.66,height,0]);pipe.rotation.z = Math.PI/2
    const elbow = add(`${role}-elbow`,torus(.1,.042,Math.PI/2),pipeMaterial,[sign*.88,height-.1,0])
    if (sign < 0) elbow.rotation.y = Math.PI
    add(`${role}-connection`,cylinder(.042,.15),pipeMaterial,[sign*.98,height-.175,0])
    for (const distance of [.49,.82]) {
      const flange = add(`${role}-flange`,cylinder(.085,.035),steel,[sign*distance,height,0]);flange.rotation.z = Math.PI/2
      for (let i=0;i<4;i++) { const angle=i*Math.PI/2;bolt(sign*(distance+.025),height+Math.cos(angle)*.062,Math.sin(angle)*.062,true) }
    }
    add(`${role}-valve`,box(.12,.105,.105),pipeMaterial,[sign*.7,height,0])
    add(`${role}-valve-stem`,cylinder(.018,.1,8),steel,[sign*.7,height+.09,0])
    const wheel = add(`${role}-valve-wheel`,torus(.075,.012),graphite,[sign*.7,height+.145,0]);wheel.rotation.x=Math.PI/2
    add(`${role}-valve-spoke`,box(.14,.014,.018),graphite,[sign*.7,height+.145,0])
    const sensor = new Group();sensor.name=`${role}-sensor`;sensor.position.set(sign*.56,height+.105,0);tank.add(sensor)
    add('flow-sensor-housing',box(.095,.085,.08),sensorMaterial,[0,0,0],sensor)
    add('flow-sensor-display',box(.06,.035,.006),graphite,[0,0,.043],sensor)
  }
  const levelSensor = new Group();levelSensor.name='level-sensor';levelSensor.position.set(-.12,1.04,0);tank.add(levelSensor)
  add('level-sensor-probe',cylinder(.018,.1,8),steel,[0,-.07,0],levelSensor)
  add('level-sensor-housing',box(.12,.09,.09),sensorMaterials[0],[0,0,0],levelSensor)
  add('level-sensor-display',box(.075,.035,.006),graphite,[0,0,.048],levelSensor)
  const fasteners = new InstancedMesh(cylinder(.018,.02,6),graphite,bolts.length);fasteners.name='fasteners'
  bolts.forEach((matrix,index)=>fasteners.setMatrixAt(index,matrix));tank.add(fasteners)
  setTankViewMode(tank,'transparent')
  return tank
}

export function setTankViewMode(tank: Group, mode: TankViewMode) {
  if (!tank.userData.industrial) return
  const materials = new Set<MeshStandardMaterial>()
  tank.traverse(object => { if (object instanceof Mesh) (Array.isArray(object.material) ? object.material : [object.material]).forEach(material => { if (material instanceof MeshStandardMaterial) materials.add(material) }) })
  for (const material of materials) {
    const role = material.userData.role
    const opacity = role === 'shell' ? mode === 'exterior' ? 1 : mode === 'sensors' ? .07 : .2
      : role === 'water' ? mode === 'sensors' ? .15 : .7
        : role === 'sensor' ? 1 : mode === 'sensors' ? .45 : 1
    const transparent = opacity < 1
    if (material.transparent !== transparent) { material.transparent=transparent;material.needsUpdate=true }
    material.opacity=opacity;material.depthWrite=!transparent
    material.emissive.copy(material.color);material.emissiveIntensity=role === 'sensor' && mode === 'sensors' ? .5 : 0
  }
  tank.userData.viewMode=mode
  highlightSensor(tank,(tank.userData.selectedSensor as SensorRole | null) ?? null)
}

import { CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshNormalMaterial, DoubleSide } from 'three'
import { createIndustrialTank } from './industrialTank'
export { setTankViewMode, type TankViewMode } from './industrialTank'

/** Fixed schematic, deliberately unrelated to telemetry or physical dimensions. */
export function createTank(detailed = false) {
  if (detailed) return createIndustrialTank()
  const group = new Group()
  const shell = new Mesh(new CylinderGeometry(.45, .45, .9, 24, 1, true),
    new MeshBasicMaterial({ color: 0x27b9d5, wireframe: !detailed, transparent: true, opacity: detailed ? .2 : .65, side: DoubleSide, depthWrite: false }))
  shell.position.y = .45
  const water = new Mesh(new CylinderGeometry(.42, .42, .9, 24),
    new MeshBasicMaterial({ color: 0x40e2b0, transparent: true, opacity: .8 }))
  water.name = 'water'
  water.scale.y = .5 / .9
  water.position.y = .25
  const base = new Mesh(new CylinderGeometry(.5, .5, .05, 24), new MeshNormalMaterial())
  group.add(shell, water, base)
  return group
}

/** Rendering clamp only. Null hides water; it never manufactures a zero reading. */
export function setTankLevel(group: Group, level: number | null) {
  const water = group.getObjectByName('water')!
  const fraction = level === null || !Number.isFinite(level) ? 0 : Math.min(100, Math.max(0, level)) / 100
  water.visible = fraction > 0
  water.scale.y = fraction
  water.position.y = .9 * fraction / 2
  water.userData.level = level
}

export function disposeTank(group: Group) {
  const geometries = new Set<import('three').BufferGeometry>()
  const surfaces = new Set<import('three').Material>()
  group.traverse(object => {
    if (object instanceof Mesh) {
      geometries.add(object.geometry)
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      materials.forEach(material => surfaces.add(material))
      if ('isInstancedMesh' in object && object.isInstancedMesh) (object as import('three').InstancedMesh).dispose()
    }
  })
  geometries.forEach(geometry => geometry.dispose())
  surfaces.forEach(material => material.dispose())
  group.clear()
}

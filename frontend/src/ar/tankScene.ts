import { CylinderGeometry, SphereGeometry, Group, Mesh, MeshBasicMaterial, MeshNormalMaterial, DoubleSide } from 'three'

/** Fixed schematic, deliberately unrelated to telemetry or physical dimensions. */
export function createTank(detailed = false) {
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
  if (detailed) {
    for (const [name, x, y, color] of [
      ['inlet', -.7, .72, 0x3989e8], ['outlet', .7, .14, 0xe7ae4c],
    ] as const) {
      const pipe = new Mesh(new CylinderGeometry(.045, .045, .6, 12), new MeshBasicMaterial({ color }))
      pipe.rotation.z = Math.PI / 2
      pipe.position.set(x, y, 0)
      pipe.name = name
      const sensor = new Mesh(new SphereGeometry(.065, 12, 8), new MeshBasicMaterial({ color }))
      sensor.position.set(x, y + .09, 0)
      sensor.name = `${name}-sensor`
      group.add(pipe, sensor)
    }
    const levelSensor = new Mesh(new SphereGeometry(.065, 12, 8), new MeshBasicMaterial({ color: 0x40e2b0 }))
    levelSensor.position.set(0, .95, 0)
    levelSensor.name = 'level-sensor'
    group.add(levelSensor)
  }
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
  group.traverse(object => {
    if (object instanceof Mesh) {
      object.geometry.dispose()
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      materials.forEach(material => material.dispose())
    }
  })
  group.clear()
}

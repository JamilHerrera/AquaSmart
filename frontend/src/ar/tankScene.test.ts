import { describe, expect, it, vi } from 'vitest'
import { Mesh } from 'three'
import { createTank, disposeTank, setTankLevel } from './tankScene'

describe('schematic tank resources', () => {
  it('renders measured fractions and hides unknown or empty water without changing input', () => {
    const tank = createTank(true)
    const water = tank.getObjectByName('water')!
    setTankLevel(tank, 42.5)
    expect(water.scale.y).toBe(.425)
    expect(water.position.y).toBeCloseTo(.9 * .425 / 2)
    setTankLevel(tank, 100); expect(water.scale.y).toBe(1)
    setTankLevel(tank, 0); expect(water.visible).toBe(false)
    setTankLevel(tank, null); expect(water.visible).toBe(false)
    expect(water.userData.level).toBeNull()
    disposeTank(tank)
  })
  it('provides three proposed sensor positions and inlet/outlet pipes', () => {
    const tank = createTank(true)
    for (const name of ['level-sensor', 'inlet-sensor', 'outlet-sensor', 'inlet', 'outlet']) expect(tank.getObjectByName(name)).toBeTruthy()
    disposeTank(tank)
  })
  it('creates a bounded three-mesh schematic and disposes every geometry/material', () => {
    const tank = createTank()
    expect(tank.children).toHaveLength(3)
    const releases = tank.children.flatMap(child => {
      const mesh = child as Mesh
      return [vi.spyOn(mesh.geometry, 'dispose'), vi.spyOn(mesh.material as import('three').Material, 'dispose')]
    })
    disposeTank(tank)
    expect(tank.children).toHaveLength(0)
    releases.forEach(release => expect(release).toHaveBeenCalledOnce())
  })
})

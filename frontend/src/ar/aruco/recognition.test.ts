import { expect, it } from 'vitest'
import type { Marker } from 'js-aruco2'
import { createDetector, createRawDetector, uniqueContours } from './detector'
import { markerImage } from '../../../labs/aruco/fixtures'
import { markerTankIds, selectTank } from './selection'
import { safePose, reprojectionError, materiallyDifferent } from './pose'
const tanks = Object.values(markerTankIds).map((id, i) => ({ id, name: `Demo ${i}`, sector_id: 's', capacity_m3: 50 }))
it('keeps raw 270-degree evidence and corrects only the repeated contour', () => {
  const image = markerImage(1, { angle: 270 })
  expect(createRawDetector().detect(image).map(marker => marker.id)).toEqual([1,1])
  expect(createDetector().detect(image).map(marker => marker.id)).toEqual([1])
})
it('preserves two physical markers with the same ID and rejects scene selection', () => {
  const image = markerImage(null), tile = markerImage(1, { size: 100 })
  for (const shift of [-140,140]) for (let y = 0; y < 480; y++) for (let x = 0; x < 640; x++) {
    if (x + shift < 0 || x + shift >= 640) continue
    const index = (y * 640 + x) * 4, target = (y * 640 + x + shift) * 4
    for (let c = 0; c < 3; c++) image.data[target + c] = Math.min(image.data[target + c], tile.data[index + c])
  }
  const markers = createDetector().detect(image)
  expect(markers.map(marker => marker.id)).toEqual([1,1])
  expect(selectTank(markers, tanks)).toBeNull()
})
it.each([0,1,2])('maps ID %i by stable UUID regardless of list order or name', id => {
  const markers = createDetector().detect(markerImage(id))
  expect(selectTank(markers, [...tanks].reverse())?.tank.id).toBe(markerTankIds[id])
})
it('fails closed for unknown IDs, absent tanks and multiple different markers', () => {
  const marker = createDetector().detect(markerImage(0))[0]
  expect(selectTank([{...marker,id:99}], tanks)).toBeNull()
  expect(selectTank([marker], [])).toBeNull()
  expect(selectTank([marker,{...marker,id:1}], tanks)).toBeNull()
})
it('does not merge conflicting code orientations or different IDs at one contour', () => {
  const marker = createDetector().detect(markerImage(0))[0]
  expect(uniqueContours([marker,{...marker,id:1}])).toHaveLength(2)
  expect(uniqueContours([marker,{...marker,corners:[...marker.corners.slice(1),marker.corners[0]]}])).toHaveLength(2)
})
it('provides a finite front-facing pose and rejects degenerate inputs', () => {
  const marker = createDetector().detect(markerImage(0))[0]
  expect(safePose(marker,640,480)).not.toBeNull()
  expect(safePose({...marker,corners:[{x:NaN,y:0}]},640,480)).toBeNull()
  expect(safePose({...marker,corners:Array(4).fill({x:0,y:0})},640,480)).toBeNull()
})
it('rejects points behind the camera and differentiates materially different rotations', () => {
  const rotation = [[1,0,0],[0,1,0],[0,0,1]]
  const a = {rotation,translation:[0,0,3]}
  expect(materiallyDifferent(a,a)).toBe(false)
  expect(materiallyDifferent(a,{rotation:[[1,0,0],[0,0,-1],[0,1,0]],translation:[0,0,3]})).toBe(true)
  expect(reprojectionError({rotation,translation:[0,0,-1]}, {corners:[],id:0,hammingDistance:0} as Marker,640,480)).toBe(Infinity)
})

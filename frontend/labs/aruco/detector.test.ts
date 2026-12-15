import { describe, expect, it } from 'vitest'
import { createDetector, estimatePose, markerIds, markerSvg } from './detector'
import { markerImage } from './fixtures'

describe('js-aruco2 controlled recognition, unfiltered IDs', () => {
  it.each(markerIds)('recognizes ID %i with four corners and printable SVG', id => {
    const detected = createDetector().detect(markerImage(id))
    expect(detected.map(marker => marker.id)).toEqual([id])
    expect(detected[0].corners).toHaveLength(4)
    expect(detected[0].hammingDistance).toBe(0)
    expect(markerSvg(id)).toContain('crispEdges')
    expect(estimatePose(detected[0], 640, 480)).not.toBeNull()
  })
  it('changes identity immediately when only the interior changes and the border stays fixed', () => {
    const detector = createDetector()
    for (const id of [0, 1, 2, 0, 2, 1]) expect(detector.detect(markerImage(id)).map(marker => marker.id)).toEqual([id])
  })
  it('rejects white, incorrect pattern and fully hidden marker, then recovers', () => {
    const detector = createDetector()
    expect(detector.detect(markerImage(0)).map(marker => marker.id)).toEqual([0])
    for (const image of [markerImage(null), markerImage(0, { wrong: true }), markerImage(0, { occlusion: 1 })]) expect(detector.detect(image)).toEqual([])
    expect(detector.detect(markerImage(2)).map(marker => marker.id)).toEqual([2])
  })
  it.each([0, 15, 90, 180, 270])('recognizes rotation %i degrees', angle => {
    expect(createDetector().detect(markerImage(1, { angle })).map(marker => marker.id)).toEqual([1])
  })
  it.each([80, 140, 280])('recognizes size %i pixels', size => {
    expect(createDetector().detect(markerImage(2, { size })).map(marker => marker.id)).toEqual([2])
  })
  it('recognizes affine tilt and lower synthetic contrast', () => {
    const detector = createDetector()
    expect(detector.detect(markerImage(0, { shear: .4 })).map(marker => marker.id)).toEqual([0])
    expect(detector.detect(markerImage(1, { dark: 30, light: 150 })).map(marker => marker.id)).toEqual([1])
  })
  it.each([.05, .15, .35])('partial occlusion %f never returns a wrong identity', occlusion => {
    expect(createDetector().detect(markerImage(2, { occlusion })).every(marker => marker.id === 2)).toBe(true)
  })
  it('retains no previous ID after an empty image', () => {
    const detector = createDetector()
    detector.detect(markerImage(1))
    expect(detector.detect(markerImage(null))).toEqual([])
    expect(detector.detect(markerImage(0)).map(marker => marker.id)).toEqual([0])
  })
})

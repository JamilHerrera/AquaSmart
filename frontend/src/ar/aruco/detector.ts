import library from 'js-aruco2'
import posit from 'js-aruco2/src/posit1.js'
import type { Marker } from 'js-aruco2'

export const markerIds = [0, 1, 2] as const
export const dictionaryName = 'ARUCO_MIP_36h12'
// Exact matches only. This is a Hamming distance, not AR.js confidence.
export function createRawDetector() { return new library.AR.Detector({ dictionaryName, maxHammingDistance: 0 }) }
export function sameContour(a: Marker, b: Marker) {
  if (a.id !== b.id || a.corners.length !== 4 || b.corners.length !== 4) return false
  const edge = Math.min(...a.corners.map((p, i) => Math.hypot(p.x - a.corners[(i + 1) % 4].x, p.y - a.corners[(i + 1) % 4].y)))
  const tolerance = Math.min(4, edge * .02)
  // Corners are already code-oriented by the decoder. Different orientation is
  // not merged: conflicting poses must remain ambiguous, not silently selected.
  return a.corners.every((p, i) => Math.hypot(p.x - b.corners[i].x, p.y - b.corners[i].y) <= tolerance)
}
export function uniqueContours(markers: Marker[]) {
  return markers.filter((marker, i) => !markers.slice(0, i).some(previous => sameContour(previous, marker)))
}
export function createDetector() {
  const detector = createRawDetector()
  const detect = detector.detect.bind(detector)
  detector.detect = image => uniqueContours(detect(image))
  return detector
}
export function markerSvg(id: number) {
  return createDetector().dictionary.generateSVG(id).replace('<svg ', '<svg shape-rendering="crispEdges" ')
}
/** Unit marker, guessed focal length: illustrative pose, never physical metrology. */
export function estimatePose(marker: Marker, width: number, height: number) {
  const result = new posit.POS.Posit(1, Math.max(width, height)).pose(marker.corners.map(point => ({ x: point.x - width / 2, y: height / 2 - point.y })))
  if (![result.bestError, ...result.bestTranslation, ...result.bestRotation.flat()].every(Number.isFinite)) return null
  return { error: result.bestError, translation: result.bestTranslation, rotation: result.bestRotation }
}

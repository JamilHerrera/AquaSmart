import posit from 'js-aruco2/src/posit1.js'
import type { Marker } from 'js-aruco2'
export interface Pose { rotation: number[][]; translation: number[] }
const points = [[-.5,.5],[.5,.5],[.5,-.5],[-.5,-.5]]
function finite(pose: Pose) { return pose.translation.length === 3 && pose.rotation.length === 3 && [...pose.translation, ...pose.rotation.flat()].every(Number.isFinite) }
export function reprojectionError(pose: Pose, marker: Marker, width: number, height: number) {
  if (!finite(pose)) return Infinity
  const focal = Math.max(width, height)
  let error = 0
  for (let i = 0; i < 4; i++) {
    const [x, y] = points[i]
    const position = pose.rotation.map((row, index) => row[0] * x + row[1] * y + pose.translation[index])
    if (position[2] <= 0) return Infinity
    error += (focal * position[0] / position[2] + width / 2 - marker.corners[i].x) ** 2
      + (height / 2 - focal * position[1] / position[2] - marker.corners[i].y) ** 2
  }
  return Math.sqrt(error / 4)
}
export function materiallyDifferent(a: Pose, b: Pose) {
  const trace = a.rotation.reduce((sum, row, i) => sum + row.reduce((value, item, j) => value + item * b.rotation[i][j], 0), 0)
  const angle = Math.acos(Math.max(-1, Math.min(1, (trace - 1) / 2)))
  const distance = Math.hypot(...a.translation.map((value, i) => value - b.translation[i]))
  return angle > Math.PI / 15 || distance > .1
}
/** Reject two materially different solutions with similar reprojection errors. */
export function safePose(marker: Marker, width: number, height: number): Pose | null {
  if (marker.corners.length !== 4 || marker.corners.some(point => !Number.isFinite(point.x) || !Number.isFinite(point.y))) return null
  try {
    const result = new posit.POS.Posit(1, Math.max(width, height)).pose(marker.corners.map(p => ({ x: p.x - width / 2, y: height / 2 - p.y })))
    const poses = [
      { rotation: result.bestRotation, translation: result.bestTranslation },
      { rotation: result.alternativeRotation, translation: result.alternativeTranslation },
    ].map(pose => ({ pose, error: reprojectionError(pose, marker, width, height) })).sort((a,b) => a.error - b.error)
    const [first, second] = poses
    if (!Number.isFinite(first.error) || first.error > 3) return null
    if (second.error - first.error <= .75 && materiallyDifferent(first.pose, second.pose)) return null
    return first.pose
  } catch { return null }
}

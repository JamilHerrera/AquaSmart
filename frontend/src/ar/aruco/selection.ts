import type { Marker } from 'js-aruco2'
import type { Tank } from '../../api/monitoring'
export const markerTankIds: Readonly<Record<number, string>> = Object.freeze({
  0: '30000000-0000-4000-8000-000000000001',
  1: '30000000-0000-4000-8000-000000000002',
  2: '30000000-0000-4000-8000-000000000003',
})
/** One physical contour only: never select arbitrarily from multiple markers. */
export function selectTank(markers: Marker[], tanks: Tank[]) {
  if (markers.length !== 1) return null
  const id = markerTankIds[markers[0].id]
  if (!id) return null
  const matching = tanks.filter(tank => tank.id === id)
  return matching.length === 1 ? { marker: markers[0], tank: matching[0] } : null
}

import type { Sensor } from '../api/monitoring'
export const sensorRoles = ['level','inlet','outlet'] as const
export type SensorRole = typeof sensorRoles[number]
export const sensorDefinitions = {
  level: { group: 'level-sensor', label: 'Sensor de nivel', type: 'Nivel', purpose: 'Consultar la altura de agua disponible en el tanque.' },
  inlet: { group: 'inlet-sensor', label: 'Sensor de caudal de entrada', type: 'Caudal de entrada', purpose: 'Consultar el caudal que ingresa al tanque.' },
  outlet: { group: 'outlet-sensor', label: 'Sensor de caudal de salida', type: 'Caudal de salida', purpose: 'Consultar el caudal que sale del tanque.' },
} as const
export function resolveSensor(sensors: Sensor[], tankId: string, role: SensorRole) {
  const matches = sensors.filter(sensor => sensor.tank_id === tankId && (role === 'level'
    ? sensor.measurement_kind === 'level' : sensor.measurement_kind === 'flow' && sensor.flow_role === role))
  return matches.length === 1 ? matches[0] : null
}

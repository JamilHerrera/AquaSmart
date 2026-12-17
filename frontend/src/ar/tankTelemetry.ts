import type { Overview } from '../api/monitoring'
import { resolveSensor, type SensorRole } from './sensorRoles'
export type VisualState = 'normal' | 'unknown' | 'offline' | 'warning' | 'critical'
export interface SensorVisual { value: number | null; state: VisualState; messages: string[] }
export type TankTelemetry = Record<SensorRole,SensorVisual> & {running?:boolean}
/** Presentation of server facts only: never evaluates numeric anomaly thresholds. */
export function tankTelemetry(data: Overview,tankId: string,running=true): TankTelemetry {
  const visual=(role:SensorRole):SensorVisual=>{
    const sensor=resolveSensor(data.sensors,tankId,role)
    const alerts=sensor?data.alerts.filter(alert=>alert.sensor_id===sensor.id && !alert.closed_at):[]
    const state: VisualState=!sensor?'unknown':sensor.telemetry_status==='offline'?'offline'
      :alerts.some(alert=>alert.severity==='critical')?'critical':alerts.length?'warning':!sensor.latest_reading?'unknown':'normal'
    return {value:state==='offline'?null:sensor?.latest_reading?.value??null,state,messages:alerts.map(alert=>alert.message)}
  }
  return {level:visual('level'),inlet:visual('inlet'),outlet:visual('outlet'),running}
}

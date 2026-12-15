import type { Overview, Tank } from '../api/monitoring'
import { measurementTime } from './HistoryChart'
import { formatMeasurement } from '../measurementFormat'
import { TankWater } from './TankWater'

export function TankCard({ tank, data, onVisualize }: { tank: Tank; data: Overview; onVisualize?(): void }) {
  const sensors = data.sensors.filter(sensor => sensor.tank_id === tank.id)
  const sensor = sensors.find(item => item.measurement_kind === 'level')
  const level = sensor?.latest_reading?.value ?? null
  const alerts = data.alerts.filter(alert => !alert.closed_at && sensors.some(item => item.id === alert.sensor_id))
  const state = alerts.some(alert => alert.severity === 'critical') ? 'critical' : alerts.length ? 'warning' : level === null ? 'neutral' : 'normal'
  const flow = (role: 'inlet' | 'outlet') => { const reading = sensors.find(item => item.flow_role === role)?.latest_reading; return reading ? `${formatMeasurement(reading.value)} L/min` : 'Sin muestras' }
  return <article className={`tank-card tank-${state}`}><div className="tank-card-top"><h3>{tank.name}</h3><span className={`badge ${state}`}>{{ critical: 'Crítico', warning: 'Advertencia', normal: 'Normal', neutral: 'Sin muestras' }[state]}</span></div>
    <p>{data.sectors.find(item => item.id === tank.sector_id)?.name}</p>
    <div className="tank-visual-row"><div className="tank-vessel" role="meter" aria-label={`Nivel de ${tank.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={level ?? undefined} aria-valuetext={level === null ? 'Sin muestras' : `${formatMeasurement(level)}%`}>
      <TankWater level={level} /><span className="vessel-lines" /></div>
      <div className="tank-level"><strong>{level === null ? '—' : `${formatMeasurement(level)}%`}</strong><span>nivel sintético</span><small>Capacidad {tank.capacity_m3} m³</small></div></div>
    <div className="tank-flows"><span>↓ Entrada<strong>{flow('inlet')}</strong></span><span>↑ Salida<strong>{flow('outlet')}</strong></span></div>
    <div className="tank-meta"><span>{sensor?.latest_reading ? measurementTime(sensor.latest_reading.measured_at) : 'Sin hora registrada'}</span></div>
    {onVisualize && <button className="refresh-button" onClick={onVisualize} aria-label={`Visualización 3D de ${tank.name}`}>Visualización 3D</button>}
  </article>
}

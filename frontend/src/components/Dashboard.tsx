import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import type { Overview, Alert } from '../api/monitoring'
import { TankCard } from './TankCard'
import { IncidentThumbnail } from './IncidentThumbnail'
import { formatMeasurement } from '../measurementFormat'
import { ModuleHeading } from './ModuleHeading'
import { HistoryChart, measurementTime } from './HistoryChart'
import { Icon, type IconName } from './Icon'

function Empty({ children }: { children: string }) { return <p className="empty">{children}</p> }
const TankViewer = lazy(() => import('../ar/TankViewer').then(module => ({ default: module.TankViewer })))
const TankScanner = lazy(() => import('../ar/aruco/TankScanner').then(module => ({ default: module.TankScanner })))

export function Dashboard({ data, refreshKey, onReportAlert, onIncidentSelect, running = true }: { data: Overview; refreshKey: number; running?:boolean; onReportAlert?: (alert: Alert) => void; onIncidentSelect?: (id: string) => void }) {
  const { summary } = data
  const [selectedTankId, setSelectedTankId] = useState('')
  const [scanning, setScanning] = useState(false)
  const selectedTank = data.tanks.find(tank => tank.id === selectedTankId)
  const stats: { label: string; value: number; detail: string; icon: IconName; tone: string }[] = [
    { label: 'Tanques', value: summary.tanks, detail: `${summary.sectors} sectores en la residencial`, icon: 'tank', tone: 'blue' },
    { label: 'Sensores', value: summary.sensors, detail: `${summary.sensors_with_readings} con muestras registradas`, icon: 'sensor', tone: 'cyan' },
    { label: 'Alertas activas', value: summary.active_alerts, detail: 'Históricas o detectadas por reglas', icon: 'alert', tone: 'amber' },
    { label: 'Incidentes abiertos', value: summary.open_incidents, detail: 'Incluye los que están en progreso', icon: 'incident', tone: 'violet' },
  ]
  const activeAlerts = data.alerts.filter(alert => alert.closed_at === null)
  const previousAlerts = useRef(new Set(activeAlerts.map(alert => alert.id)))
  const [announcement, setAnnouncement] = useState({ sequence: 0, message: '' })
  useEffect(() => {
    const active = data.alerts.filter(alert => alert.closed_at === null)
    const added = active.filter(alert => !previousAlerts.current.has(alert.id))
    const removed = [...previousAlerts.current].some(id => !active.some(alert => alert.id === id))
    previousAlerts.current = new Set(active.map(alert => alert.id))
    if (added.length) {
      const message = added.map(alert => {
        const sensor = data.sensors.find(item => item.id === alert.sensor_id)
        const tank = data.tanks.find(item => item.id === sensor?.tank_id)
        return `Nueva alerta ${alert.severity === 'critical' ? 'crítica' : 'de advertencia'}${tank ? ` en ${tank.name}` : ''}: ${alert.message}`
      }).join(' ')
      // Replacing only this child also announces distinct alerts with identical wording.
      setAnnouncement(current => ({ sequence: current.sequence + 1, message }))
    } else if (removed) {
      setAnnouncement(current => ({ ...current, message: '' }))
    }
  }, [data.alerts, data.sensors, data.tanks])
  return <>
    {scanning && <Suspense fallback={<p role="status">Cargando escáner…</p>}><TankScanner data={data} running={running} onClose={() => setScanning(false)} /></Suspense>}
    {selectedTank && <Suspense fallback={<p role="status">Cargando visor 3D…</p>}><TankViewer tank={selectedTank} data={data} running={running} onClose={() => setSelectedTankId('')} /></Suspense>}
    <section className="stats-grid" aria-label="Indicadores de la residencial">
      {stats.map(stat => <article className="stat-card" key={stat.label}>
        <div><p>{stat.label}</p><strong>{stat.value}</strong><span>{stat.detail}</span></div>
        <span className={`stat-icon ${stat.tone}`}><Icon name={stat.icon} /></span>
      </article>)}
    </section>
    <section id="tanks" className="tank-section module-section module-tanks" aria-labelledby="tanks-title">
      <ModuleHeading id="tanks-title" icon="tank" eyebrow="RESERVAS DE AGUA" title="El agua, tanque a tanque"
        description="Consulta el nivel, la capacidad y los caudales de cada tanque." />
      <button className="refresh-button" onClick={() => setScanning(true)}>Escanear tanque</button>
      <div className="tanks-grid">{!data.tanks.length ? <Empty>No hay tanques registrados.</Empty> : data.tanks.map(tank => {
        return <TankCard key={tank.id} tank={tank} data={data} onVisualize={() => setSelectedTankId(tank.id)} />
      })}</div>
    </section>
    <div className="analysis-grid"><HistoryChart sensors={data.sensors} tanks={data.tanks} refreshKey={refreshKey} />
      <section id="alerts" className="panel alerts-panel module-section module-alerts" aria-labelledby="alerts-title">
        <ModuleHeading id="alerts-title" icon="alert" eyebrow="ATENCIÓN Y SEGUIMIENTO" title="Alertas activas"
          description="Señales detectadas que requieren revisión humana."><span className="count-pill">{activeAlerts.length}</span></ModuleHeading>
        <p className="sr-only" role="status" aria-live="polite" aria-atomic="true" aria-label="Nuevas alertas"><span key={announcement.sequence}>{announcement.message}</span></p>
        {!activeAlerts.length ? <Empty>No hay alertas activas.</Empty> : <ul className="alert-list">{activeAlerts.map(alert => {
          const sensor = data.sensors.find(item => item.id === alert.sensor_id)
          return <li key={alert.id}><span className={`alert-icon ${alert.severity}`}><Icon name="alert" /></span><div>
            <span className={`severity-text ${alert.severity}`}>{alert.severity === 'critical' ? 'CRÍTICA' : 'ATENCIÓN'}</span>
            <p>{alert.message}</p><small>{alert.origin === 'simulation' ? 'Simulación IoT' : 'Histórica'} · {data.tanks.find(tank => tank.id === sensor?.tank_id)?.name} · {measurementTime(alert.opened_at)}</small>
            {onReportAlert && <button className="inline-action" onClick={() => onReportAlert(alert)}>Reportar incidente →</button>}
          </div></li>
        })}</ul>}
        <p className="panel-note">Reglas configurables sobre mediciones sintéticas. Una posible fuga requiere verificación humana.</p>
        {data.alerts.some(alert => alert.closed_at !== null) && <details className="archived-alerts"><summary>Alertas archivadas ({data.alerts.filter(alert => alert.closed_at !== null).length})</summary>
          <ul>{data.alerts.filter(alert => alert.closed_at !== null).map(alert => <li key={alert.id}>
            <strong>{alert.origin === 'simulation' ? 'Simulación' : 'Histórica'}</strong> · {alert.message}</li>)}</ul>
        </details>}
      </section></div>
    <div className="detail-grid"><section id="sensors" className="panel module-section module-sensors" aria-labelledby="sensors-title">
      <ModuleHeading id="sensors-title" icon="sensor" eyebrow="RED DE MONITOREO" title="Estado de sensores"
        description="Disponibilidad y última muestra de los sensores demostrativos." />
      {!data.sensors.length ? <Empty>No hay sensores registrados.</Empty> : <div className="table-scroll"><table className="sensor-table">
        <thead><tr><th>Sensor / tanque</th><th>Estado configurado</th><th>Última muestra</th></tr></thead>
        <tbody>{data.sensors.map(sensor => <tr key={sensor.id}><td><strong>{sensor.name}</strong>
          <small>{data.tanks.find(tank => tank.id === sensor.tank_id)?.name}</small></td>
          <td><span className={`badge ${sensor.status === 'enabled' ? 'info' : 'neutral'}`}>
            {sensor.status === 'enabled' ? 'Habilitado' : 'Deshabilitado'}</span>
            <small className={sensor.telemetry_status === 'offline' ? 'telemetry-offline' : 'telemetry-label'}>
              {sensor.telemetry_status === 'offline' ? 'Sin comunicación' : sensor.telemetry_status === 'online' ? 'Comunicación demo activa' : sensor.telemetry_status === 'pending' ? 'Esperando comunicación' : 'Histórico · sin simulación'}</small></td>
          <td>{sensor.latest_reading ? <>{formatMeasurement(sensor.latest_reading.value)} <span className="muted">{sensor.unit}</span></> : <span className="muted">Sin muestras</span>}</td>
        </tr>)}</tbody></table></div>}
    </section>
    <section id="incidents" className="panel module-section module-incidents" aria-labelledby="incidents-title">
      <ModuleHeading id="incidents-title" icon="incident" eyebrow="BITÁCORA DE LA RESIDENCIAL" title="Incidentes recientes"
        description="Evidencia y seguimiento de los reportes registrados." />
      {!data.incidents.length ? <Empty>No hay incidentes registrados.</Empty> : <ul className="incident-list">{data.incidents.map(incident =>
        <li key={incident.id}><span className={`incident-dot ${incident.status}`} /><div>
          <span className={`badge ${incident.status === 'resolved' ? 'resolved' : 'neutral'}`}>
            {{ open: 'Abierto', in_progress: 'En progreso', resolved: 'Resuelto' }[incident.status]}</span>
          <p>{incident.title || incident.description}</p><small>{data.tanks.find(tank => tank.id === incident.tank_id)?.name} · {measurementTime(incident.created_at)}</small>
          {onIncidentSelect && <button className="inline-action" onClick={() => onIncidentSelect(incident.id)}>Ver detalle y seguimiento →</button>}
        </div><IncidentThumbnail id={incident.id} hasPhoto={incident.has_photo} onOpen={() => onIncidentSelect?.(incident.id)} /></li>)}</ul>}
    </section></div>
  </>
}

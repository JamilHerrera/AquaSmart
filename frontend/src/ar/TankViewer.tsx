import { useEffect, useRef, useState } from 'react'
import type { Overview, Tank } from '../api/monitoring'
import { formatMeasurement } from '../measurementFormat'
import { measurementTime } from '../components/HistoryChart'
import { createSession, type Session } from './modelSession'
import { TankViewControls } from './TankViewControls'
import type { TankViewMode } from './tankScene'
import { SensorInspector, type SensorSelection } from './SensorInspector'
import type { SensorRole } from './sensorRoles'
import { tankTelemetry } from './tankTelemetry'
import { TankDiagnostics } from './TankDiagnostics'
import './viewer.css'

export function TankViewer({ tank, data, onClose, running=true }: { tank: Tank; data: Overview; running?:boolean; onClose(): void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const owned = useRef<Session | null>(null)
  const sensors = data.sensors.filter(sensor => sensor.tank_id === tank.id)
  const levelSensor = sensors.find(sensor => sensor.measurement_kind === 'level')
  const level = levelSensor?.latest_reading?.value ?? null
  const latestLevel = useRef(level)
  latestLevel.current = level
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [viewMode, setViewMode] = useState<TankViewMode>('transparent')
  const [sensorSelection,setSensorSelection]=useState<SensorSelection | null>(null)
  function selectSensor(role: SensorRole | null) {
    setSensorSelection(role ? {tankId:tank.id,role} : null)
    owned.current?.selectSensor?.(role)
  }
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const modal = dialog.current
    modal?.showModal?.()
    return () => { if (modal?.open && modal.isConnected) modal.close?.(); previous?.focus() }
  }, [])
  useEffect(() => {
    let current = true
    setSensorSelection(null)
    const session = createSession(viewport.current!, { level: latestLevel.current,
      onSensorSelect: role => { if (current) setSensorSelection(role ? {tankId:tank.id,role} : null) },
      onFailure: () => { if (current) setError('La escena se interrumpió. Vuelve a abrir el visor.') } })
    owned.current = session
    session.ready.then(() => { if (current) setLoading(false) }).catch(() => {
      if (current) { setLoading(false); setError('No se pudo preparar el visor. Comprueba WebGL 2.') }
    })
    return () => { current = false; session.stop(); owned.current = null }
  }, [tank.id])
  useEffect(() => { owned.current?.setLevel?.(level) }, [level])
  useEffect(() => { owned.current?.setViewMode?.(viewMode) }, [viewMode,tank.id])
  useEffect(()=>{owned.current?.setTelemetry?.(tankTelemetry(data,tank.id,running))},[data,tank.id,running])
  const alerts = data.alerts.filter(alert => !alert.closed_at && sensors.some(sensor => sensor.id === alert.sensor_id))
  return <dialog className="tank-viewer" ref={dialog} aria-labelledby="tank-viewer-title" onCancel={event => { event.preventDefault(); onClose() }}>
    <header className="viewer-header"><div><p className="eyebrow">VISUALIZACIÓN 3D · DATOS SIMULADOS</p><h2 id="tank-viewer-title">{tank.name}</h2></div>
      <button className="refresh-button" onClick={onClose} aria-label="Cerrar visor">Cerrar</button></header>
    <p>Tanque industrial ilustrativo con lecturas sintéticas. Componentes y sensores propuestos, sin certificación hidráulica. No mide el tanque físico.</p>
    <TankViewControls value={viewMode} onChange={setViewMode} />
    <div className="viewer-actions">
      <button className="refresh-button" disabled={loading} onClick={() => owned.current?.reset?.()}>Restablecer perspectiva</button>
      <button className="refresh-button" disabled={loading} onClick={() => owned.current?.zoom?.(.8)}>Acercar</button>
      <button className="refresh-button" disabled={loading} onClick={() => owned.current?.zoom?.(1.25)}>Alejar</button>
    </div>
    <p role="status">{loading ? 'Preparando visor…' : 'Arrastra con el ratón para rotar; usa la rueda para acercar o alejar.'}</p>
    {error && <p role="alert" className="error-banner">{error}</p>}
    <div className="viewer-grid"><div className="viewer-stage-wrap"><div className="viewer-stage" ref={viewport} aria-label={`Modelo 3D de ${tank.name}`} /></div>
      <section className="viewer-information" aria-label="Datos del tanque seleccionado">
        <dl><dt>Nivel sintético</dt><dd>{level === null ? 'Sin muestras' : `${formatMeasurement(level)}%`}</dd><dt>Capacidad nominal</dt><dd>{formatMeasurement(tank.capacity_m3)} m³</dd></dl>
        <p>{levelSensor?.latest_reading ? measurementTime(levelSensor.latest_reading.measured_at) : 'Sin hora de lectura'} · {levelSensor?.telemetry_status === 'offline' ? 'Sin comunicación: última lectura conservada' : 'Origen sintético'}</p>
        <SensorInspector data={data} tankId={tank.id} selection={sensorSelection} onSelect={selectSensor} />
        <TankDiagnostics data={data} tankId={tank.id} running={running} />
        <details><summary>Resumen del tanque</summary>
        <h3>Sensores: ubicación propuesta</h3>
        <ul>{(['level', 'inlet', 'outlet'] as const).map(role => {
          const sensor = sensors.find(item => role === 'level' ? item.measurement_kind === 'level' : item.flow_role === role)
          return <li className={`viewer-sensor sensor-${role}`} key={role}><strong>{role === 'level' ? 'Nivel · parte superior' : role === 'inlet' ? 'Entrada · tubería azul' : 'Salida · tubería ámbar'}</strong><span>{sensor?.name ?? 'Sin sensor registrado'} · {sensor?.latest_reading ? `${formatMeasurement(sensor.latest_reading.value)} ${sensor.unit}` : 'Sin muestras'}</span></li>
        })}</ul>
        <p>Posiciones ilustrativas, sin calibración ni escala física. El porcentaje de nivel no equivale automáticamente al porcentaje de volumen.</p>
        <h3>Alertas activas</h3>{alerts.length ? <ul>{alerts.map(alert => <li key={alert.id}>{alert.severity === 'critical' ? 'Crítica' : 'Advertencia'}: {alert.message}</li>)}</ul> : <p>Sin alertas activas para este tanque.</p>}
        </details>
      </section></div>
  </dialog>
}

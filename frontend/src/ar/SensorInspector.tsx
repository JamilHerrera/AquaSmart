import type { Overview } from '../api/monitoring'
import { formatMeasurement } from '../measurementFormat'
import { resolveSensor, sensorDefinitions, sensorRoles, type SensorRole } from './sensorRoles'

export interface SensorSelection { tankId: string; role: SensorRole }
export function SensorInspector({data,tankId,selection,onSelect}: {data: Overview; tankId: string | null; selection: SensorSelection | null; onSelect(role: SensorRole | null): void}) {
  const role = selection?.tankId === tankId ? selection.role : null
  const sensor = tankId && role ? resolveSensor(data.sensors,tankId,role) : null
  const reading = sensor?.latest_reading
  const measuredAt = reading?.measured_at && Number.isFinite(Date.parse(reading.measured_at)) ? reading.measured_at : null
  const alerts = sensor ? data.alerts.filter(alert => alert.sensor_id === sensor.id) : []
  const communication = {online:'En línea',offline:'Sin comunicación',historical:'Histórico',pending:'Pendiente'}
  return <section className="sensor-inspector" aria-label="Sensor seleccionado">
    <h3>Sensores interactivos</h3>
    <p>Datos sintéticos · ubicaciones ilustrativas, sin certificación industrial. Haz clic o toca un sensor; también puedes usar estos botones con teclado.</p>
    <fieldset><legend>Seleccionar sensor</legend><div className="viewer-actions">{sensorRoles.map(item => <button className="refresh-button" type="button" key={item}
      disabled={!tankId} aria-pressed={role===item} onClick={()=>onSelect(role===item ? null : item)}>{sensorDefinitions[item].label}</button>)}</div></fieldset>
    <button className="refresh-button" type="button" disabled={!role} onClick={()=>onSelect(null)}>Deseleccionar sensor</button>
    <p aria-live="polite" aria-atomic="true">{role ? `Seleccionado: ${sensor?.name ?? sensorDefinitions[role].label}.` : 'Ningún sensor seleccionado.'}</p>
    {role ? <><h4>{sensor?.name ?? sensorDefinitions[role].label}</h4><p>{sensorDefinitions[role].purpose}</p>
      {!sensor ? <p>No hay un sensor único asociado a este tanque y función.</p> : <dl>
        <dt>Tipo</dt><dd>{sensorDefinitions[role].type}</dd>
        <dt>Lectura actual</dt><dd>{reading ? formatMeasurement(reading.value) : 'Sin lectura disponible'}</dd>
        <dt>Unidad</dt><dd>{sensor.unit}</dd>
        <dt>Comunicación</dt><dd>{sensor.telemetry_status ? communication[sensor.telemetry_status] : 'No informada'}</dd>
        <dt>Última lectura (Honduras)</dt><dd>{measuredAt ? <time dateTime={measuredAt}>{new Intl.DateTimeFormat('es-HN',{dateStyle:'medium',timeStyle:'medium',timeZone:'America/Tegucigalpa'}).format(new Date(measuredAt))}</time> : 'Fecha no disponible'}</dd>
      </dl>}
      {sensor && <><h4>Alertas relacionadas</h4>{alerts.length ? <ul>{alerts.map(alert=><li key={alert.id}>{alert.severity==='critical'?'Crítica':'Advertencia'} · {alert.closed_at?'Archivada':'Activa'}: {alert.message}</li>)}</ul> : <p>Sin alertas relacionadas.</p>}</>}
    </> : <p>{tankId ? 'Selecciona uno de los tres sensores para consultar su función y datos.' : 'Identifica un único tanque con pose confiable para seleccionar sensores.'}</p>}
  </section>
}

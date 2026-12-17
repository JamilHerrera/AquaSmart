import type { Overview } from '../api/monitoring'
import { formatMeasurement } from '../measurementFormat'
import { tankTelemetry } from './tankTelemetry'
import { sensorDefinitions, sensorRoles } from './sensorRoles'
const labels={normal:'Sin alerta activa',unknown:'Sin lectura',offline:'Sin comunicación',warning:'⚠ Advertencia',critical:'! Condición crítica'}
export function TankDiagnostics({data,tankId,running=true}: {data:Overview;tankId:string;running?:boolean}) {
  const telemetry=tankTelemetry(data,tankId)
  return <section className="tank-diagnostics" aria-label="Diagnóstico visual"><h3>Estado y flujo ilustrativo</h3>
    <ul>{sensorRoles.map(role=><li key={role} className={`diagnosis-${telemetry[role].state}`}><strong>{sensorDefinitions[role].type}: {labels[telemetry[role].state]}</strong>
      {role!=='level' && <span> · {telemetry[role].value===null?'Sin lectura de caudal':`${formatMeasurement(telemetry[role].value)} L/min${telemetry[role].value===0?' · sin flujo':''}`} · {role==='inlet'?'→ entrada al tanque':'→ salida del tanque'}</span>}
      {telemetry[role].messages.map((message,i)=><p key={i}>{message}</p>)}</li>)}</ul>
    <small>{!running?'Movimiento ilustrativo detenido. ':''}Flechas de última lectura, velocidad ilustrativa limitada; no es un cálculo hidráulico certificado. Una posible fuga requiere inspección humana; no se conoce su ubicación.</small>
  </section>
}

import { useEffect, useRef, useState } from 'react'
import type { Overview } from '../../api/monitoring'
import { formatMeasurement } from '../../measurementFormat'
import { startCamera } from './camera'
import { createOverlay } from './overlay'
import { safePose } from './pose'
import { selectTank } from './selection'
import { MarkerSheet } from './MarkerSheet'
import { TankViewControls } from '../TankViewControls'
import type { TankViewMode } from '../tankScene'
import { SensorInspector, type SensorSelection } from '../SensorInspector'
import type { SensorRole } from '../sensorRoles'
import { tankTelemetry, type TankTelemetry } from '../tankTelemetry'
import { TankDiagnostics } from '../TankDiagnostics'
import '../viewer.css'
import './scanner.css'

export function TankScanner({ data, onClose, running:simulationRunning=true }: { data: Overview; running?:boolean; onClose(): void }) {
  const dialog = useRef<HTMLDialogElement>(null), video = useRef<HTMLVideoElement>(null), corners = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLDivElement>(null)
  const latestData = useRef(data); latestData.current = data
  const latestRunning=useRef(simulationRunning);latestRunning.current=simulationRunning
  const camera = useRef<ReturnType<typeof startCamera> | null>(null), overlay = useRef<ReturnType<typeof createOverlay> | null>(null)
  const generation = useRef(0), lastMetrics = useRef(0)
  const [running, setRunning] = useState(false), [message, setMessage] = useState('Cámara apagada.'), [error, setError] = useState('')
  const [tankId, setTankId] = useState(''), [metrics, setMetrics] = useState('')
  const trackedTank=useRef<string | null>(null)
  const [sensorSelection,setSensorSelection]=useState<SensorSelection | null>(null)
  function selectSensor(role: SensorRole | null) {
    const id=trackedTank.current
    setSensorSelection(role && id ? {tankId:id,role} : null)
    overlay.current?.selectSensor?.(role)
  }
  const [viewMode, setViewMode] = useState<TankViewMode>('transparent')
  const latestMode = useRef(viewMode);latestMode.current = viewMode
  useEffect(() => { overlay.current?.setViewMode?.(viewMode) },[viewMode])
  const tank = data.tanks.find(item => item.id === tankId)
  const sensors = data.sensors.filter(sensor => sensor.tank_id === tankId)
  const alerts = data.alerts.filter(alert => !alert.closed_at && sensors.some(sensor => sensor.id === alert.sensor_id))
  function release() { generation.current++; camera.current?.stop(); camera.current = null; overlay.current?.stop(); overlay.current = null }
  function stop() { release();trackedTank.current=null;setSensorSelection(null); setRunning(false); setTankId(''); setMetrics(''); setMessage('Cámara apagada.') }
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null, modal = dialog.current
    modal?.showModal?.()
    window.addEventListener('pagehide', stop)
    return () => { window.removeEventListener('pagehide', stop); release(); if (modal?.open && modal.isConnected) modal.close?.(); previous?.focus() }
  }, [])
  async function start() {
    stop(); setError(''); setRunning(true); setMessage('Solicitando cámara…')
    const active = generation.current
    let confirmedId = '', confirmations = 0
    let cachedData: Overview | null=null,cachedId='',cachedRunning=simulationRunning,cachedVisual: TankTelemetry | null=null
    try {
      overlay.current = createOverlay(stage.current!,{
        onSensorSelect:(role,id)=>{if(active===generation.current)setSensorSelection(role && id && id===trackedTank.current ? {tankId:id,role} : null)},
        onFailure:()=>{if(active===generation.current){stop();setError('La escena gráfica se interrumpió. Cámara detenida; vuelve a iniciar el visor.')}}
      })
      overlay.current.setViewMode?.(latestMode.current)
      const session = startCamera(video.current!, corners.current!, frame => {
        if (active !== generation.current) return
        if (frame.width > 0 && frame.height > 0 && stage.current) stage.current.style.aspectRatio = `${frame.width} / ${frame.height}`
        const selected = selectTank(frame.markers, latestData.current.tanks)
        const pose = selected ? safePose(selected.marker, frame.width, frame.height) : null
        if (!selected || !pose) {
          overlay.current?.hide();trackedTank.current=null;setSensorSelection(null); setTankId(''); confirmedId = ''; confirmations = 0
          setMessage(frame.markers.length > 1 ? 'Varios marcadores: muestra solo uno. Modelo oculto.' : selected ? 'Pose ambigua o no confiable. Ajusta la inclinación; modelo oculto.' : frame.markers.length ? 'Marcador sin tanque asociado. Modelo oculto.' : 'Buscando marcador completo. Modelo oculto.')
        } else {
          if (confirmedId === selected.tank.id) confirmations++; else { confirmedId = selected.tank.id; confirmations = 1; overlay.current?.hide();trackedTank.current=null;setSensorSelection(null); setTankId('') }
          if (confirmations >= 2) {
            const level = latestData.current.sensors.find(sensor => sensor.tank_id === selected.tank.id && sensor.measurement_kind === 'level')?.latest_reading?.value ?? null
            overlay.current?.show(pose, frame.width, frame.height, selected.tank.id, level)
            if(cachedData!==latestData.current || cachedId!==selected.tank.id || cachedRunning!==latestRunning.current){cachedData=latestData.current;cachedId=selected.tank.id;cachedRunning=latestRunning.current;cachedVisual=tankTelemetry(cachedData,cachedId,cachedRunning)}
            overlay.current?.setTelemetry?.(cachedVisual!)
            trackedTank.current=selected.tank.id
            setTankId(selected.tank.id); setMessage(`ID ${selected.marker.id} detectado · ${selected.tank.name}. Pose aproximada.`)
          } else setMessage('Confirmando marcador…')
        }
        if (performance.now() - lastMetrics.current > 500) { setMetrics(`${frame.capture} · ${frame.fps.toFixed(1)} FPS · detección ${frame.processingMs.toFixed(1)} ms`); lastMetrics.current = performance.now() }
      }, () => { if (active === generation.current) { stop(); setError('La cámara se interrumpió o la página se ocultó. Actívala para reanudar.') } }, { estimatePose: false })
      camera.current = session
      await session.ready
      if (active === generation.current) setMessage('Buscando marcador completo…')
    } catch (caught) {
      if (active !== generation.current) return
      stop()
      const name = caught && typeof caught === 'object' && 'name' in caught && typeof caught.name === 'string' ? caught.name : ''
      setError(name === 'NotAllowedError' ? 'Permiso de cámara rechazado. Revisa los permisos del navegador.' : name === 'SecurityError' ? 'Se requiere localhost o HTTPS.' : 'No se pudo iniciar. Comprueba cámara integrada o USB disponible y WebGL 2.')
    }
  }
  return <dialog className="tank-viewer tank-scanner" ref={dialog} aria-labelledby="scanner-title" onCancel={event => { event.preventDefault(); onClose() }}>
    <header className="viewer-header"><div><p className="eyebrow">REALIDAD AUMENTADA EXPERIMENTAL</p><h2 id="scanner-title">Escanear tanque</h2></div><button className="refresh-button" onClick={onClose}>Cerrar escáner</button></header>
    <p>Datos simulados de AquaSmart. La cámara identifica un marcador; no mide el tanque físico. Pose y posiciones de sensores aproximadas, sin calibración métrica.</p>
    <div className="viewer-actions"><button className="refresh-button" disabled={running} onClick={start}>Activar cámara</button><button className="refresh-button" disabled={!running} onClick={stop}>Detener cámara</button></div>
    <TankViewControls value={viewMode} onChange={setViewMode} />
    <p role="status">{message}</p>{error && <p role="alert" className="error-banner">{error}</p>}
    <div className="viewer-grid"><div className="scanner-stage-wrap"><div className="scanner-stage" ref={stage}><video ref={video} muted playsInline /><canvas className="scanner-corners" ref={corners} aria-label="Esquinas del marcador" /></div><small>{metrics}</small></div>
      <section className="viewer-information" aria-label="Tanque identificado">{tank ? <><h3>{tank.name}</h3><dl><dt>Capacidad nominal</dt><dd>{formatMeasurement(tank.capacity_m3)} m³</dd><dt>Estado</dt><dd>{alerts.some(alert => alert.severity === 'critical') ? 'Alerta crítica' : alerts.length ? 'Advertencia' : 'Sin alertas activas'}</dd></dl>
        <ul>{(['level','inlet','outlet'] as const).map(role => { const sensor = sensors.find(item => role === 'level' ? item.measurement_kind === 'level' : item.flow_role === role); return <li key={role}><strong>{role === 'level' ? 'Nivel' : role === 'inlet' ? 'Entrada' : 'Salida'}</strong>: {sensor?.latest_reading ? `${formatMeasurement(sensor.latest_reading.value)} ${sensor.unit}` : 'Sin muestras'} · {sensor?.telemetry_status === 'offline' ? 'Sin comunicación; última lectura' : 'Lectura sintética'}</li> })}</ul>
        <h4>Alertas activas</h4>{alerts.length ? <ul>{alerts.map(alert => <li key={alert.id}>{alert.message}</li>)}</ul> : <p>Sin alertas activas.</p>}</> : <p>No hay un tanque identificado con pose confiable. Encuadra un único marcador ID 0, 1 o 2.</p>}
        <SensorInspector data={data} tankId={tankId || null} selection={sensorSelection} onSelect={selectSensor} />
        {tank && <TankDiagnostics data={data} tankId={tank.id} running={simulationRunning} />}
      </section></div>
    <p>Usa buena iluminación, margen blanco completo y evita reflejos. Ante pérdida o ambigüedad se ocultan modelo y datos. Sin micrófono, grabación ni transmisión de imágenes.</p>
    <MarkerSheet tanks={data.tanks} /><a href="/aruco/LICENSE-js-aruco2.txt">Licencias del reconocimiento</a>
  </dialog>
}

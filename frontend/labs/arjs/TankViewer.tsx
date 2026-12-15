import { useEffect, useRef, useState } from 'react'
import type { Overview, Tank } from '../../src/api/monitoring'
import { formatMeasurement } from '../../src/measurementFormat'
import { measurementTime } from '../../src/components/HistoryChart'
import { createSession, type Diagnostics, type Mode, type Session } from './session'
import { captureProfiles, markerPaths, type CameraDiagnostics, type CaptureProfile, type MarkerChoice } from '../../src/ar/cameraDiagnostics'
import { trackingPolicy, type TrackingState } from '../../src/ar/trackingStability'
import '../../src/ar/viewer.css'

export function TankViewer({ tank, data, onClose }: { tank: Tank; data: Overview; onClose(): void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const owned = useRef<Session | null>(null)
  const sensors = data.sensors.filter(sensor => sensor.tank_id === tank.id)
  const levelSensor = sensors.find(sensor => sensor.measurement_kind === 'level')
  const level = levelSensor?.latest_reading?.value ?? null
  const latestLevel = useRef(level)
  latestLevel.current = level
  const [mode, setMode] = useState<Mode>('model')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tracking, setTracking] = useState<TrackingState>('searching')
  const [paused, setPaused] = useState(false)
  const [profile, setProfile] = useState<CaptureProfile>('balanced')
  const [marker, setMarker] = useState<MarkerChoice>('sharp')
  const [cameraInfo, setCameraInfo] = useState<CameraDiagnostics | null>(null)
  const [metrics, setMetrics] = useState<Diagnostics | null>(null)
  const showDiagnostics = useRef(false)
  const activeProfile = mode === 'camera' ? profile : 'balanced'
  const activeMarker = mode === 'camera' ? marker : 'hiro'

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const modal = dialog.current
    modal?.showModal?.()
    return () => {
      // StrictMode replays effects while still connected: release native modal
      // inertness before restoring focus and capturing it on the next setup.
      if (modal?.open && modal.isConnected) modal.close?.()
      previous?.focus()
    }
  }, [])
  useEffect(() => {
    const hide = () => { if (document.hidden) { setPaused(true); owned.current?.stop() } }
    const leave = () => owned.current?.stop()
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('pagehide', leave)
    return () => { document.removeEventListener('visibilitychange', hide); window.removeEventListener('pagehide', leave) }
  }, [])
  useEffect(() => {
    if (paused) return
    let current = true
    setLoading(true); setError(''); setTracking('searching'); setCameraInfo(null); setMetrics(null)
    const session = createSession(viewport.current!, { mode, detailed: true, level: latestLevel.current,
      facingMode: 'user', captureProfile: activeProfile, marker: activeMarker, onTracking: () => {},
      onTrackingState: state => { if (current) setTracking(state) },
      onCameraInfo: info => { if (current) setCameraInfo(info) },
      onMetrics: value => { if (current && showDiagnostics.current) setMetrics(value) },
      onFailure: () => { if (current) { setError('La escena se interrumpió. Vuelve a abrir el visor.'); setLoading(false) } },
    })
    owned.current = session
    session.ready.then(() => { if (current) setLoading(false) }).catch(caught => {
      if (!current) return
      const name = caught instanceof Error ? caught.name : ''
      setError(name === 'NotAllowedError' ? 'Permiso de cámara rechazado. Puedes volver a la vista 3D.'
        : name === 'NotReadableError' || name === 'NotFoundError' ? 'Cámara no disponible u ocupada. Revisa la cámara integrada o USB y vuelve a 3D.'
          : name === 'SecurityError' ? 'Se requiere localhost o HTTPS seguro para activar la cámara.'
            : 'No se pudo preparar el visor. Comprueba WebGL 2 y los recursos locales.')
      setLoading(false)
    })
    return () => { current = false; session.stop(); if (owned.current === session) owned.current = null }
  }, [mode, tank.id, paused, activeProfile, activeMarker])
  useEffect(() => { owned.current?.setLevel?.(level) }, [level])

  const alerts = data.alerts.filter(alert => !alert.closed_at && sensors.some(sensor => sensor.id === alert.sensor_id))
  return <dialog className="tank-viewer" ref={dialog} aria-labelledby="tank-viewer-title" onCancel={event => { event.preventDefault(); onClose() }}>
    <header className="viewer-header"><div><p className="eyebrow">VISUALIZACIÓN 3D · DATOS SIMULADOS</p><h2 id="tank-viewer-title">{tank.name}</h2></div>
      <button className="refresh-button" onClick={onClose} aria-label="Cerrar visor">Cerrar</button></header>
    <p>Tanque esquemático transparente. La cámara muestra lecturas sintéticas; no mide el tanque físico.</p>
    <div className="viewer-actions">
      <button className="refresh-button" onClick={() => { setPaused(false); setMode('camera') }} disabled={mode === 'camera' && !paused}>Activar realidad aumentada</button>
      <button className="refresh-button" onClick={() => { setPaused(false); setMode('model') }} disabled={mode === 'model' && !paused}>Volver a 3D sin cámara</button>
      <button className="refresh-button" disabled={mode !== 'model' || loading || paused} onClick={() => owned.current?.reset?.()}>Restablecer perspectiva</button>
      <button className="refresh-button" disabled={mode !== 'model' || loading || paused} onClick={() => owned.current?.zoom?.(.8)}>Acercar</button>
      <button className="refresh-button" disabled={mode !== 'model' || loading || paused} onClick={() => owned.current?.zoom?.(1.25)}>Alejar</button>
    </div>
    <div className="viewer-capture-options">
      <label>Marcador<select value={marker} onChange={event => setMarker(event.target.value as MarkerChoice)}>{Object.entries(markerPaths).map(([value, item]) => <option key={value} value={value}>{item.label}</option>)}</select></label>
      <label>Captura y procesamiento<select value={profile} onChange={event => setProfile(event.target.value as CaptureProfile)}>{Object.entries(captureProfiles).map(([value, item]) => <option key={value} value={value}>{item.label}</option>)}</select></label>
      <a href="/ar-assets/print.html" target="_blank" rel="noreferrer">Abrir e imprimir marcadores</a>
      <a href={markerPaths[marker].image} download>Descargar marcador seleccionado</a>
    </div>
    <p role="status">{paused ? 'Visor detenido al ocultar la página. Elige un modo para reanudar.' : loading ? 'Preparando visor…' : mode === 'camera' ? tracking === 'detected' ? 'Marcador detectado.' : tracking === 'lost' ? 'Marcador perdido. Vuelve a encuadrarlo.' : 'Buscando marcador. Encúadralo completo.' : 'Arrastra con el ratón para rotar; usa la rueda para acercar o alejar.'}</p>
    {error && <p role="alert" className="error-banner">{error}</p>}
    {mode === 'camera' && <p className="panel-note">RA experimental: el motor conserva una dependencia con avisos de seguridad pendientes. Utiliza únicamente esta demo local con datos sintéticos.</p>}
    {mode === 'camera' && <p className="viewer-guidance">Mantén todo el borde dentro de la guía, ocupando aproximadamente un tercio del encuadre. Evita reflejos y movimientos rápidos; si está borroso, aléjalo ligeramente. Cambiar perfil o marcador reinicia la cámara.</p>}
    <div className="viewer-grid"><div className="viewer-stage-wrap"><div className="viewer-stage" ref={viewport} aria-label={`Modelo 3D de ${tank.name}`} />
      {mode === 'camera' && !paused && <div className={`viewer-frame frame-${tracking}`} aria-hidden="true"><span /></div>}</div>
      <section className="viewer-information" aria-label="Datos del tanque seleccionado">
        <dl><dt>Nivel sintético</dt><dd>{level === null ? 'Sin muestras' : `${formatMeasurement(level)}%`}</dd><dt>Capacidad nominal</dt><dd>{formatMeasurement(tank.capacity_m3)} m³</dd></dl>
        <p>{levelSensor?.latest_reading ? measurementTime(levelSensor.latest_reading.measured_at) : 'Sin hora de lectura'} · {levelSensor?.telemetry_status === 'offline' ? 'Sin comunicación: última lectura conservada' : 'Origen sintético'}</p>
        <h3>Sensores: ubicación propuesta</h3>
        <ul>{(['level', 'inlet', 'outlet'] as const).map(role => {
          const sensor = sensors.find(item => role === 'level' ? item.measurement_kind === 'level' : item.flow_role === role)
          return <li className={`viewer-sensor sensor-${role}`} key={role}><strong>{role === 'level' ? 'Nivel · parte superior' : role === 'inlet' ? 'Entrada · tubería azul' : 'Salida · tubería ámbar'}</strong><span>{sensor?.name ?? 'Sin sensor registrado'} · {sensor?.latest_reading ? `${formatMeasurement(sensor.latest_reading.value)} ${sensor.unit}` : 'Sin muestras'}</span></li>
        })}</ul>
        <p>Posiciones ilustrativas, sin calibración ni escala física. El porcentaje de nivel no equivale automáticamente al porcentaje de volumen.</p>
        <h3>Alertas activas</h3>{alerts.length ? <ul>{alerts.map(alert => <li key={alert.id}>{alert.severity === 'critical' ? 'Crítica' : 'Advertencia'}: {alert.message}</li>)}</ul> : <p>Sin alertas activas para este tanque.</p>}
      </section></div>
    <details onToggle={event => { showDiagnostics.current = event.currentTarget.open }}><summary>Diagnóstico técnico de RA (opcional)</summary>
      <p>Solo valores técnicos locales; sin identificadores de cámara ni fotogramas. Confianza mínima {trackingPolicy.confidence}; confirmación {trackingPolicy.confirmationFrames} fotogramas; pérdida {trackingPolicy.lossMs} ms; confirmación reciente ≤{trackingPolicy.confirmationHoldMs} ms; suavizado {trackingPolicy.smoothingMs} ms; escala RA 60 %.</p>
      {cameraInfo ? <dl><dt>Captura solicitada / efectiva</dt><dd>{cameraInfo.requested} / {cameraInfo.effective}</dd><dt>Procesamiento</dt><dd>{cameraInfo.processing}</dd><dt>FPS configurados por cámara</dt><dd>{cameraInfo.fps ?? 'No informado'}</dd><dt>Enfoque efectivo / capacidades</dt><dd>{cameraInfo.focus} / {cameraInfo.focusModes}</dd><dt>Rangos de ancho / alto</dt><dd>{cameraInfo.supportedWidth} / {cameraInfo.supportedHeight}</dd></dl> : <p>Inicia la cámara para consultar su configuración efectiva.</p>}
      {metrics && <p>Render {metrics.fps} FPS · Detección {metrics.detectionFps ?? '—'} FPS · Última confianza {metrics.confidence?.toFixed(3) ?? 'Sin candidato'} · Aceptados {metrics.accepted ?? 0} / rechazados {metrics.rejected ?? 0} · Primera adquisición {metrics.acquisitionMs ?? '—'} ms / última recuperación {metrics.recoveryMs ?? '—'} ms.</p>}
    </details>
    <details><summary>Marcador, privacidad y riesgo experimental de RA</summary>
      <p>El marcador seleccionado ancla el tanque elegido manualmente; aún no identifica tanques individuales. Hiro anterior se conserva para comparación. Usa otra pantalla o papel frente a la cámara integrada o USB.</p>
      <p>Sin grabación, envío de imágenes ni micrófono. Al ocultar o cerrar el visor se detiene la cámara. Para cámara USB, configura la cámara predeterminada en el navegador.</p>
      <p>El adaptador AR.js es experimental y contiene Axios 1.13.1 incrustado con avisos de seguridad. No está corregido por un override. Solo carga patrón y calibración locales; no está aprobado para producción comercial.</p>
    </details>
  </dialog>
}

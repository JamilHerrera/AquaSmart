import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { markerIds, markerSvg } from './detector'
import { startCamera, type FrameResult } from './camera'
import '../../src/theme.css'
import './style.css'

function App() {
  const video = useRef<HTMLVideoElement>(null)
  const overlay = useRef<HTMLCanvasElement>(null)
  const owned = useRef<ReturnType<typeof startCamera> | null>(null)
  const [running, setRunning] = useState(false)
  const [status, setStatus] = useState('Cámara apagada.')
  const [result, setResult] = useState<FrameResult | null>(null)
  const previousIds = useRef('')
  const everDetected = useRef(false)
  const lastMetrics = useRef(0)
  const generation = useRef(0)
  function stop() { generation.current++; owned.current?.stop(); owned.current = null; setRunning(false); setResult(null); setStatus('Cámara apagada.'); previousIds.current = ''; everDetected.current = false }
  useEffect(() => () => { generation.current++; owned.current?.stop() }, [])
  async function start() {
    stop()
    const active = generation.current
    setRunning(true); setStatus('Solicitando cámara…')
    const session = startCamera(video.current!, overlay.current!, value => {
      if (active !== generation.current) return
      const ids = value.markers.map(marker => marker.id).join(', ')
      const changed = ids !== previousIds.current
      if (ids) everDetected.current = true
      if (changed) { setStatus(ids ? `Detectado: ID ${ids}.` : 'Marcador perdido.'); previousIds.current = ids }
      else if (!ids && !everDetected.current) setStatus('Buscando marcador completo…')
      if (changed || performance.now() - lastMetrics.current >= 250) { setResult(value); lastMetrics.current = performance.now() }
    }, () => { if (active === generation.current) { stop(); setStatus('Cámara interrumpida u oculta. Actívala para reanudar.') } })
    owned.current = session
    try { await session.ready; if (active === generation.current) setStatus('Buscando marcador completo…') }
    catch (error) {
      if (active !== generation.current) return
      stop()
      const name = error instanceof Error ? error.name : ''
      setStatus(name === 'NotAllowedError' ? 'Permiso rechazado. Revisa el permiso de cámara del navegador.' : name === 'SecurityError' ? 'Usa localhost o HTTPS.' : 'Cámara no disponible u ocupada. Revisa la cámara integrada o USB.')
    }
  }
  function download(id: number) {
    const url = URL.createObjectURL(new Blob([markerSvg(id)], { type: 'image/svg+xml' }))
    const link = document.createElement('a'); link.href = url; link.download = `aquasmart-aruco-${id}.svg`; link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return <main><h1>AquaSmart · Laboratorio ArUco</h1>
    <p>Prueba independiente. No mide un tanque ni consulta FastAPI. Sin grabación, transmisión de imágenes ni micrófono.</p>
    <button onClick={start} disabled={running}>Activar cámara</button> <button onClick={stop} disabled={!running}>Detener cámara</button> <button onClick={() => window.print()}>Imprimir marcadores</button>
    <p role="status" aria-live="polite">{status}</p>
    <div className="capture"><video ref={video} muted playsInline /><canvas ref={overlay} aria-label="Esquinas e identificadores detectados" /></div>
    <p>Encuadra todo el borde negro, deja margen blanco, evita reflejos y usa iluminación uniforme. Selecciona tu cámara integrada o USB en los permisos del navegador.</p>
    <dl><dt>Identificadores actuales</dt><dd>{result?.markers.map(marker => marker.id).join(', ') || 'Ninguno'}</dd><dt>Captura / procesamiento</dt><dd>{result ? `${result.capture} / ${result.width} × ${result.height}` : 'Sin captura'}</dd><dt>Detección FPS / tiempo último fotograma</dt><dd>{result ? `${result.fps.toFixed(1)} / ${result.processingMs.toFixed(1)} ms` : 'Sin datos'}</dd></dl>
    <details><summary>Pose aproximada (experimental)</summary><p>POSIT1, marcador unitario y focal estimada. Sin calibración, escala métrica ni corrección de distorsión; no usar para inspecciones físicas.</p><pre>{result?.pose ? JSON.stringify(result.pose, null, 2) : 'Sin pose válida'}</pre></details>
    <section className="markers"><h2>Marcadores ARUCO_MIP_36h12</h2>{markerIds.map(id => <article key={id}><h3>ID {id}</h3><div dangerouslySetInnerHTML={{ __html: markerSvg(id) }} /><button onClick={() => download(id)}>Descargar ID {id} (SVG)</button></article>)}</section>
    <p>Coincidencia exacta: distancia Hamming 0. La pérdida borra inmediatamente la identidad; no se hereda la del fotograma anterior. <a href="/LICENSE-js-aruco2.txt">Licencias y avisos oficiales</a>.</p>
  </main>
}
createRoot(document.getElementById('root')!).render(<App />)

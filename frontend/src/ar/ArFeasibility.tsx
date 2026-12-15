import { useEffect, useRef, useState } from 'react'
import { createSession, type Diagnostics, type Mode, type Session } from '../../labs/arjs/session'

function failureMessage(error: unknown) {
  const name = error instanceof Error ? error.name : ''
  if (name === 'NotAllowedError') return 'Permiso de cámara rechazado. Puedes volver a autorizarlo o usar la vista 3D.'
  if (name === 'NotFoundError' || name === 'NotReadableError') return 'Cámara no disponible u ocupada. Cierra otras aplicaciones o usa la vista 3D.'
  if (name === 'SecurityError') return 'La cámara requiere HTTPS o localhost seguro. Revisa el reenvío USB.'
  return 'No se pudo iniciar la escena o el seguimiento. Comprueba WebGL 2 y los recursos locales; prueba la vista 3D.'
}

export function ArFeasibility() {
  const container = useRef<HTMLDivElement>(null)
  const owned = useRef<Session | null>(null)
  const generation = useRef(0)
  const [mode, setMode] = useState<Mode | null>(null)
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState('Cámara apagada. Elige una opción para comenzar.')
  const [error, setError] = useState('')
  const [metrics, setMetrics] = useState<Diagnostics | null>(null)

  function stop() {
    generation.current++
    owned.current?.stop()
    owned.current = null
    setMode(null); setLoading(false); setMetrics(null)
    setStatus('Prueba detenida. Cámara y escena liberadas.')
  }
  useEffect(() => {
    const leave = () => stop()
    const hidden = () => { if (document.hidden) stop() }
    window.addEventListener('pagehide', leave)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      generation.current++
      owned.current?.stop()
      window.removeEventListener('pagehide', leave)
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [])

  async function start(next: Mode) {
    stop()
    const current = generation.current
    setError(''); setMode(next); setLoading(true)
    setStatus(next === 'camera' ? 'Preparando cámara y seguimiento…' : 'Preparando vista 3D…')
    try {
      const session = createSession(container.current!, { mode: next,
        onTracking: found => { if (generation.current === current) setStatus(found ? 'Marcador Hiro detectado.' : 'Buscando marcador Hiro. Si se perdió, vuelve a encuadrarlo.') },
        onMetrics: value => { if (generation.current === current) setMetrics(value) },
        onFailure: () => { if (generation.current === current) { stop(); setError('La escena se interrumpió. Puedes iniciar una nueva prueba.') } },
      })
      owned.current = session
      await session.ready
      if (current !== generation.current) return
      setLoading(false)
      if (next === 'model') setStatus('Vista 3D sin cámara. Figura ilustrativa fija, sin telemetría.')
    } catch (caught) {
      if (current !== generation.current) return
      stop(); setError(failureMessage(caught))
    }
  }
  return <main className="ar-page">
    <header><p>AQUASMART · LABORATORIO LOCAL</p><h1>Prueba de realidad aumentada</h1>
      <p>Fase 12.2 experimental. Tanque esquemático con relleno fijo ilustrativo: no representa una medición física ni datos IoT.</p></header>
    <section aria-label="Controles de la prueba">
      <div className="ar-actions">
        <button onClick={() => void start('camera')} disabled={loading || mode === 'camera'}>Iniciar cámara</button>
        <button onClick={() => void start('model')} disabled={loading || mode === 'model'}>Ver en 3D sin cámara</button>
        <button onClick={stop} disabled={!mode}>Detener prueba</button>
      </div>
      <p role="status" aria-live="polite">{status}</p>
      {error && <p role="alert">{error}</p>}
      <div className="ar-viewport" ref={container} aria-label="Escena del tanque esquemático" />
      <p className="ar-metrics">{metrics ? `Renderizado observado: ${metrics.fps} FPS · ${metrics.geometries} geometrías · ${metrics.calls} llamadas de dibujo` : 'Sin medición de rendimiento todavía.'}</p>
    </section>
    <section><h2>Marcador de prueba</h2><p>Muestra o imprime este marcador en otra pantalla o papel, completo, plano y con buena iluminación. No identifica todavía tanques del catálogo.</p>
      <a href="/ar-assets/hiro.svg" target="_blank" rel="noreferrer"><img className="ar-marker" src="/ar-assets/hiro.svg" alt="Marcador Hiro: abrir para imprimir o mostrar en otra pantalla" /></a>
      <p>No se graban ni transmiten imágenes. La cámara se detiene al salir u ocultar esta página; para continuar, iníciala de nuevo.</p>
      <a href="/ar-assets/NOTICE.txt" target="_blank" rel="noreferrer">Licencias y procedencia de los recursos</a>
    </section>
  </main>
}

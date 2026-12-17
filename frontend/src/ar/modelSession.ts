import { PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createTank, disposeTank, setTankLevel, setTankViewMode, type TankViewMode } from './tankScene'
import { addTankLighting } from './sceneLighting'
import { createSensorInteraction } from './sensorInteraction'
import type { SensorRole } from './sensorRoles'
import { createFlowVisual } from './flowVisual'
import { applyTelemetry } from './modelTelemetry'
import type { TankTelemetry } from './tankTelemetry'

export interface Session { ready: Promise<void>; stop(): void; setLevel(level: number | null): void; reset(): void; zoom(factor: number): void; setViewMode?(mode: TankViewMode): void; selectSensor?(role: SensorRole | null): void;setTelemetry?(value: TankTelemetry):void }

/** Owns only Three.js resources. No detector, camera permission or extra polling. */
export function createSession(container: HTMLElement, options: { level: number | null; onFailure(): void; onSensorSelect?(role: SensorRole | null): void }): Session {
  let stopped = false
  let frame = 0
  let renderer: WebGLRenderer | undefined
  let controls: OrbitControls | undefined
  let observer: ResizeObserver | undefined
  let interaction: ReturnType<typeof createSensorInteraction> | undefined
  const scene = new Scene()
  const camera = new PerspectiveCamera(45, 4 / 3, .01, 100)
  const tank = createTank(true)
  const flow=createFlowVisual(tank)
  let telemetry: TankTelemetry | null=null,lastFrame=performance.now()
  const motion=window.matchMedia?.('(prefers-reduced-motion: reduce)')
  setTankLevel(tank, options.level)
  scene.add(tank)
  addTankLighting(scene)
  function resize() {
    const width = container.clientWidth || 640
    renderer?.setSize(width, width * .75)
  }
  function stop() {
    if (stopped) return
    stopped = true
    cancelAnimationFrame(frame)
    window.removeEventListener('resize', resize)
    window.removeEventListener('pagehide', stop)
    observer?.disconnect()
    interaction?.dispose()
    controls?.dispose()
    renderer?.domElement.removeEventListener('webglcontextlost',lost)
    disposeTank(tank)
    renderer?.dispose()
    renderer?.forceContextLoss()
    renderer?.domElement.remove()
    scene.clear()
  }
  function lost(event: Event){event.preventDefault();if(!stopped){stop();options.onFailure()}}
  async function start() {
    try {
      renderer = new WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'low-power' })
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
      renderer.setClearColor(0x0a151e, 0)
      renderer.domElement.dataset.level = String(options.level ?? 'unknown')
      container.append(renderer.domElement)
      renderer.domElement.addEventListener('webglcontextlost',lost)
      camera.position.set(1.7, 1.3, 2.3)
      controls = new OrbitControls(camera, renderer.domElement)
      controls.target.set(0, .4, 0)
      controls.enablePan = false
      controls.minDistance = 1.3
      controls.maxDistance = 7
      controls.update()
      controls.saveState()
      interaction=createSensorInteraction(tank,camera,renderer.domElement,role=>options.onSensorSelect?.(role))
      window.addEventListener('resize', resize)
      window.addEventListener('pagehide', stop)
      if (typeof ResizeObserver !== 'undefined') { observer = new ResizeObserver(resize); observer.observe(container) }
      resize()
      const render = () => {
        if (stopped) return
        try {
          const now=performance.now()
          flow.step((now-lastFrame)/1000,[telemetry?.inlet.value??null,telemetry?.outlet.value??null],(motion?.matches??false)||telemetry?.running===false);lastFrame=now
          renderer!.render(scene, camera)
          renderer!.domElement.dataset.rendered = 'true'
          frame = requestAnimationFrame(render)
        } catch { stop(); options.onFailure() }
      }
      frame = requestAnimationFrame(render)
    } catch (error) { stop(); throw error }
  }
  return { ready: start(), stop,
    setTelemetry(value){if(!stopped){telemetry=value;applyTelemetry(tank,value)}},
    selectSensor(role) { interaction?.select(role) },
    setViewMode(mode) { if (!stopped) setTankViewMode(tank,mode) },
    setLevel(level) { if (!stopped) { setTankLevel(tank, level); if (renderer) renderer.domElement.dataset.level = String(level ?? 'unknown') } },
    reset() { controls?.reset() },
    zoom(factor) {
      if (stopped || !controls) return
      const offset = camera.position.clone().sub(controls.target)
      offset.setLength(Math.max(controls.minDistance, Math.min(controls.maxDistance, offset.length() * factor)))
      camera.position.copy(controls.target).add(offset)
      controls.update()
    },
  }
}

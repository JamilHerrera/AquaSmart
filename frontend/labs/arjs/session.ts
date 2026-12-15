import { Group, Matrix4, PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createTank, disposeTank, setTankLevel } from '../../src/ar/tankScene'
import { TrackingStability, isSelectedPattern, trackingPolicy, type TrackingState } from '../../src/ar/trackingStability'
import { cameraDiagnostics, captureProfiles, markerPaths, type CameraDiagnostics, type CaptureProfile, type MarkerChoice } from '../../src/ar/cameraDiagnostics'

export type Mode = 'camera' | 'model'
export interface Session { ready: Promise<void>; stop(): void; setLevel?(level: number | null): void; reset?(): void; zoom?(factor: number): void }
export interface Diagnostics { fps: number; geometries: number; calls: number; detectionFps?: number; confidence?: number | null; accepted?: number; rejected?: number; acquisitionMs?: number | null; recoveryMs?: number | null }
export interface SessionOptions {
  mode: Mode
  onTracking(found: boolean): void
  onMetrics(metrics: Diagnostics): void
  onFailure(): void
  detailed?: boolean
  level?: number | null
  facingMode?: 'user' | 'environment'
  captureProfile?: CaptureProfile
  marker?: MarkerChoice
  onTrackingState?(state: TrackingState): void
  onCameraInfo?(info: CameraDiagnostics): void
}

/** Start synchronously returns ownership; even pending permission can be cancelled. */
export function createSession(container: HTMLElement, options: SessionOptions): Session {
  let stopped = false
  let frame = 0
  let stream: MediaStream | undefined
  let renderer: WebGLRenderer | undefined
  let video: HTMLVideoElement | undefined
  let tracker: { dispose(): void } | undefined
  let context: { arController: { dispose(): void } | null } | undefined
  let resize: (() => void) | undefined
  let timeout: ReturnType<typeof setTimeout> | undefined
  let cancelWait: (() => void) | undefined
  let controls: OrbitControls | undefined
  let camera: PerspectiveCamera | undefined
  let observer: ResizeObserver | undefined
  let trackingMetrics: Partial<Diagnostics> = {}
  const scene = new Scene()
  const tank = createTank(options.detailed)
  if (options.detailed) setTankLevel(tank, options.level ?? null)
  const anchor = new Group()
  anchor.add(tank)
  scene.add(anchor)

  function stop() {
    if (stopped) return
    stopped = true
    cancelAnimationFrame(frame)
    if (timeout) clearTimeout(timeout)
    cancelWait?.()
    stream?.getTracks().forEach(track => track.stop())
    if (video) { video.pause(); video.srcObject = null; video.remove() }
    if (resize) window.removeEventListener('resize', resize)
    tracker?.dispose()
    controls?.dispose()
    observer?.disconnect()
    context?.arController?.dispose()
    disposeTank(tank)
    renderer?.dispose()
    renderer?.forceContextLoss()
    renderer?.domElement.remove()
    scene.clear()
  }

  async function start() {
    try {
      camera = new PerspectiveCamera(45, 1, .01, 100)
      renderer = new WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'low-power' })
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
      renderer.setClearColor(0x0a151e, options.mode === 'camera' ? 0 : 1)
      container.append(renderer.domElement)
      if (options.detailed) renderer.domElement.dataset.level = String(options.level ?? 'unknown')
      let update: (() => void) | undefined
      if (options.mode === 'camera') {
        if (options.detailed) tank.scale.setScalar(trackingPolicy.arScale)
        const profile = captureProfiles[options.captureProfile ?? 'balanced']
        if (!window.isSecureContext) throw new DOMException('Secure context required', 'SecurityError')
        if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('Camera unavailable', 'NotFoundError')
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: {
          facingMode: { ideal: options.facingMode ?? 'environment' }, width: { ideal: profile.width }, height: { ideal: profile.height }, frameRate: { ideal: 30, max: 30 },
        } })
        if (stopped) { stream.getTracks().forEach(track => track.stop()); return }
        video = document.createElement('video')
        video.muted = true
        video.playsInline = true
        video.srcObject = stream
        container.prepend(video)
        await video.play()
        if (stopped) return
        const { THREEx } = await import('@ar-js-org/ar.js-threejs')
        if (stopped) return
        const sourceWidth = video.videoWidth || 640, sourceHeight = video.videoHeight || 480
        const detectionWidth = Math.min(sourceWidth, profile.processingWidth)
        const detectionHeight = Math.round(detectionWidth * sourceHeight / sourceWidth)
        const track = stream.getVideoTracks?.()[0]
        if (track) options.onCameraInfo?.(cameraDiagnostics(track, `${profile.width} × ${profile.height}`, sourceWidth, sourceHeight, detectionWidth, detectionHeight))
        const tracking = new THREEx.ArToolkitContext({ cameraParametersUrl: '/ar-assets/camera_para.dat',
          detectionMode: 'mono', canvasWidth: detectionWidth, canvasHeight: detectionHeight, maxDetectionRate: 30 })
        context = tracking
        await new Promise<void>((resolve, reject) => {
          cancelWait = () => resolve()
          timeout = setTimeout(() => reject(new Error('Tracking initialization timed out')), 20000)
          tracking.init(() => {
            if (stopped) tracking.arController?.dispose()
            clearTimeout(timeout)
            cancelWait = undefined
            resolve()
          })
        })
        if (stopped) return
        camera.projectionMatrix.copy(tracking.getProjectionMatrix())
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
        // Use the controller's public listener API: upstream ArMarkerControls installs
        // an anonymous listener and a delayed timer that its dispose cannot fully own.
        const controller = tracking.arController
        const markerId = await controller.loadMarker(markerPaths[options.marker ?? 'hiro'].pattern)
        if (stopped) return
        controller.trackPatternMarkerId(markerId, 1)
        const axes = new Matrix4().makeRotationY(Math.PI).multiply(new Matrix4().makeRotationZ(Math.PI))
        const orientation = new Matrix4().makeRotationX(Math.PI / 2)
        const matrix = new Matrix4()
        const stable = options.detailed ? new TrackingStability(anchor) : null
        let candidate: Matrix4 | null = null
        let confidence: number | null = null
        let accepted = 0, rejected = 0, detections = 0
        let acquisitionMs: number | null = null, recoveryMs: number | null = null
        const started = performance.now()
        let lostAt = started
        const onMarker = (event: { data: { type: number; marker: { idPatt: number; cfPatt: number }; matrix: number[] } }) => {
          if (!isSelectedPattern(event.data, markerId)) return
          confidence = event.data.marker.cfPatt
          if (!Number.isFinite(confidence) || confidence! < trackingPolicy.confidence) { rejected++; return }
          accepted++
          matrix.fromArray(event.data.matrix).premultiply(axes).multiply(orientation)
          if (stable) { candidate = matrix; return }
          anchor.matrix.copy(matrix)
          anchor.matrix.decompose(anchor.position, anchor.quaternion, anchor.scale)
          anchor.visible = true
        }
        controller.addEventListener('getMarker', onMarker)
        tracker = { dispose: () => controller.removeEventListener('getMarker', onMarker) }
        anchor.visible = false
        let previous = false
        let previousState: TrackingState = 'searching'
        let lastDetection = -Infinity
        let lastVideoTime = -1
        options.onTracking(false)
        options.onTrackingState?.('searching')
        let intervalStart = performance.now()
        update = () => {
          const now = performance.now()
          if (stable) stable.step(now)
          if (video!.readyState >= 2 && now - lastDetection >= 1000 / 30 && (!stable || video!.currentTime !== lastVideoTime)) {
            lastDetection = now; lastVideoTime = video!.currentTime; detections++
            candidate = null
            if (!stable) anchor.visible = false
            controller.process(video!)
            stable?.sample(candidate, now)
          }
          const state = stable?.state ?? (anchor.visible ? 'detected' : previousState === 'searching' ? 'searching' : 'lost')
          if (state !== previousState) {
            if (state === 'lost') lostAt = now
            if (state === 'detected') { if (acquisitionMs === null) acquisitionMs = Math.round(now - started); else recoveryMs = Math.round(now - lostAt) }
            previousState = state
            options.onTrackingState?.(state)
          }
          if (now - intervalStart >= 1000) {
            trackingMetrics = { detectionFps: Math.round(detections * 1000 / (now - intervalStart)), confidence, accepted, rejected, acquisitionMs, recoveryMs }
            detections = 0; intervalStart = now
          }
          if (previous !== anchor.visible) { previous = anchor.visible; options.onTracking(previous) }
        }
      } else {
        camera.position.set(1.7, 1.3, 2.3)
        camera.lookAt(0, .4, 0)
        if (options.detailed) {
          controls = new OrbitControls(camera, renderer.domElement)
          controls.target.set(0, .4, 0)
          controls.enablePan = false
          controls.minDistance = 1.3
          controls.maxDistance = 7
          controls.update()
          controls.saveState()
        }
      }
      resize = () => {
        if (!renderer) return
        // Both layers share one rectangle: no cropped video with a mismatched projection.
        const aspect = options.mode === 'camera' ? ((video?.videoWidth || 640) / (video?.videoHeight || 480)) : 4 / 3
        const width = container.clientWidth || 640
        const height = width / aspect
        container.style.aspectRatio = String(aspect)
        renderer.setSize(width, height)
        if (options.mode === 'model' && camera) { camera.aspect = aspect; camera.updateProjectionMatrix() }
      }
      window.addEventListener('resize', resize)
      if (typeof ResizeObserver !== 'undefined') { observer = new ResizeObserver(resize); observer.observe(container) }
      resize()
      let since = performance.now()
      let frames = 0
      const render = () => {
        if (stopped) return
        try {
          update?.()
          renderer!.render(scene, camera!)
          if (!renderer!.domElement.dataset.rendered) renderer!.domElement.dataset.rendered = 'true'
          frames++
          const now = performance.now()
          if (now - since >= 1000) {
            options.onMetrics({ fps: Math.round(frames * 1000 / (now - since)),
              geometries: renderer!.info.memory.geometries, calls: renderer!.info.render.calls, ...trackingMetrics })
            since = now; frames = 0
          }
          frame = requestAnimationFrame(render)
        } catch { stop(); options.onFailure() }
      }
      frame = requestAnimationFrame(render)
    } catch (error) { stop(); throw error }
  }
  return { ready: start(), stop,
    setLevel: level => {
      if (!stopped) {
        setTankLevel(tank, level)
        if (renderer) renderer.domElement.dataset.level = String(level ?? 'unknown')
      }
    },
    reset: () => controls?.reset(),
    zoom: factor => {
      if (!camera || !controls || stopped) return
      const offset = camera.position.clone().sub(controls.target)
      offset.setLength(Math.max(controls.minDistance, Math.min(controls.maxDistance, offset.length() * factor)))
      camera.position.copy(controls.target).add(offset)
      controls.update()
    },
  }
}

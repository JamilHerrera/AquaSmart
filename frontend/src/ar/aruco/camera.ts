import { createDetector, estimatePose } from './detector'
import type { Marker } from 'js-aruco2'

export interface FrameResult { markers: Marker[]; fps: number; processingMs: number; width: number; height: number; capture: string; pose: ReturnType<typeof estimatePose> }
/** Synchronous ownership also covers late permission resolution after stop(). */
export function startCamera(video: HTMLVideoElement, overlay: HTMLCanvasElement, onFrame: (result: FrameResult) => void, onFailure: () => void, options: { estimatePose?: boolean } = {}) {
  let stopped = false
  let stream: MediaStream | undefined
  let frame = 0
  let lastTime = -1
  let previous = -Infinity
  let interval = performance.now()
  let count = 0
  let fps = 0
  let lastDelivered = performance.now()
  let expired = false
  const detector = createDetector()
  const processing = document.createElement('canvas')
  const context = processing.getContext('2d', { willReadFrequently: true })
  const drawing = overlay.getContext('2d')
  function stop() {
    if (stopped) return
    stopped = true
    cancelAnimationFrame(frame)
    stream?.getTracks().forEach(track => { track.removeEventListener('ended', failed); track.stop() })
    video.pause(); video.srcObject = null
    document.removeEventListener('visibilitychange', hidden)
    window.removeEventListener('pagehide', stop)
    drawing?.clearRect(0, 0, overlay.width, overlay.height)
    processing.width = processing.height = 0
  }
  function failed() { if (!stopped) { stop(); onFailure() } }
  function hidden() { if (document.hidden) failed() }
  async function start() {
    try {
      if (!window.isSecureContext) throw new DOMException('Secure context required', 'SecurityError')
      if (!context || !drawing || !navigator.mediaDevices?.getUserMedia) throw new DOMException('Camera unavailable', 'NotFoundError')
      document.addEventListener('visibilitychange', hidden)
      window.addEventListener('pagehide', stop)
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30, max: 30 } } })
      if (stopped) { stream.getTracks().forEach(track => track.stop()); return }
      stream.getVideoTracks().forEach(track => track.addEventListener('ended', failed))
      video.srcObject = stream
      await video.play()
      if (stopped) return
      const settings = stream.getVideoTracks()[0]?.getSettings()
      const capture = `${settings?.width ?? video.videoWidth} × ${settings?.height ?? video.videoHeight}`
      function process(now: number) {
        if (stopped) return
        try {
          if (video.readyState >= 2 && video.currentTime !== lastTime && now - previous >= 1000 / 30) {
            previous = now; lastTime = video.currentTime
            lastDelivered = now; expired = false
            const width = Math.min(640, video.videoWidth || 640)
            const height = Math.round(width * (video.videoHeight || 480) / (video.videoWidth || 640))
            if (processing.width !== width || processing.height !== height) {
              processing.width = overlay.width = width; processing.height = overlay.height = height
            }
            context!.drawImage(video, 0, 0, width, height)
            const image = context!.getImageData(0, 0, width, height)
            const started = performance.now()
            const markers = detector.detect(image)
            const processingMs = performance.now() - started
            drawing!.clearRect(0, 0, width, height)
            drawing!.strokeStyle = '#40e2b0'; drawing!.fillStyle = '#40e2b0'; drawing!.lineWidth = 3; drawing!.font = '20px sans-serif'
            for (const marker of markers) {
              drawing!.beginPath(); marker.corners.forEach((point, i) => i ? drawing!.lineTo(point.x, point.y) : drawing!.moveTo(point.x, point.y))
              drawing!.closePath(); drawing!.stroke()
              marker.corners.forEach(point => drawing!.fillRect(point.x - 3, point.y - 3, 6, 6))
              drawing!.fillText(`ID ${marker.id}`, marker.corners[0].x, marker.corners[0].y - 8)
            }
            count++
            if (now - interval >= 1000) { fps = count * 1000 / (now - interval); count = 0; interval = now }
            onFrame({ markers, fps, processingMs, width, height, capture, pose: options.estimatePose !== false && markers.length ? estimatePose(markers[0], width, height) : null })
          }
          if (!expired && now - lastDelivered > 500) {
            expired = true
            drawing!.clearRect(0, 0, overlay.width, overlay.height)
            onFrame({ markers: [], fps: 0, processingMs: 0, width: processing.width, height: processing.height, capture, pose: null })
          }
          frame = requestAnimationFrame(process)
        } catch { failed() }
      }
      frame = requestAnimationFrame(process)
    } catch (error) { stop(); throw error }
  }
  return { ready: start(), stop }
}

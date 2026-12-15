import { afterEach, expect, it, vi } from 'vitest'
import { startCamera } from './camera'
vi.mock('./detector', () => ({ createDetector: () => ({ detect: () => [] }), estimatePose: () => null }))
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })
function prepare() {
  const stop = vi.fn()
  const track = { stop, addEventListener: vi.fn(), removeEventListener: vi.fn(), getSettings: () => ({ width: 640, height: 480 }) }
  const stream = { getTracks: () => [track], getVideoTracks: () => [track] } as unknown as MediaStream
  vi.stubGlobal('isSecureContext', true)
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ clearRect: vi.fn() } as unknown as CanvasRenderingContext2D)
  vi.stubGlobal('requestAnimationFrame', vi.fn().mockReturnValue(10))
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  return { stream, stop }
}
it('releases late camera permission without starting a processing loop', async () => {
  const { stream, stop } = prepare()
  let resolve!: (stream: MediaStream) => void
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: () => new Promise<MediaStream>(done => { resolve = done }) } })
  const session = startCamera(document.createElement('video'), document.createElement('canvas'), vi.fn(), vi.fn())
  session.stop(); resolve(stream); await session.ready
  expect(stop).toHaveBeenCalledOnce()
  expect(requestAnimationFrame).not.toHaveBeenCalled()
})
it('supports repeated owned start/stop and idempotent release', async () => {
  const { stream, stop } = prepare()
  const permission = vi.fn().mockResolvedValue(stream)
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: permission } })
  for (let i = 0; i < 3; i++) {
    const video = document.createElement('video')
    const session = startCamera(video, document.createElement('canvas'), vi.fn(), vi.fn())
    await session.ready; session.stop(); session.stop()
    expect(video.srcObject).toBeNull()
  }
  expect(stop).toHaveBeenCalledTimes(3)
  expect(permission.mock.calls[0][0].audio).toBe(false)
})
it('propagates denied permission without leaking internal exceptions to UI', async () => {
  prepare()
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn().mockRejectedValue(new DOMException('Denied', 'NotAllowedError')) } })
  await expect(startCamera(document.createElement('video'), document.createElement('canvas'), vi.fn(), vi.fn()).ready).rejects.toMatchObject({ name: 'NotAllowedError' })
})
it('stops capture when the page is hidden', async () => {
  const { stream, stop } = prepare()
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn().mockResolvedValue(stream) } })
  const failure = vi.fn()
  const session = startCamera(document.createElement('video'), document.createElement('canvas'), vi.fn(), failure)
  await session.ready
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  document.dispatchEvent(new Event('visibilitychange'))
  expect(stop).toHaveBeenCalledOnce(); expect(failure).toHaveBeenCalledOnce()
})

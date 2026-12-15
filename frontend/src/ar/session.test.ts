import { afterEach, describe, expect, it, vi } from 'vitest'
import { Matrix4 } from 'three'
import { createSession } from '../../labs/arjs/session'

const mocks = vi.hoisted(() => ({ dispose: vi.fn(), lose: vi.fn(), render: vi.fn(),
  controllerDispose: vi.fn(), add: vi.fn(), remove: vi.fn(), process: vi.fn(),
  load: vi.fn(), track: vi.fn(), init: vi.fn(),
}))
vi.mock('@ar-js-org/ar.js-threejs', () => ({ THREEx: { ArToolkitContext: class {
  arController = { dispose: mocks.controllerDispose, addEventListener: mocks.add, removeEventListener: mocks.remove,
    process: mocks.process, loadMarker: mocks.load, trackPatternMarkerId: mocks.track }
  init(callback: () => void) { mocks.init(callback) }
  getProjectionMatrix() { return new Matrix4() }
} } }))
vi.mock('three', async importOriginal => {
  const actual = await importOriginal<typeof import('three')>()
  return { ...actual, WebGLRenderer: class {
    domElement = document.createElement('canvas')
    info = { memory: { geometries: 3 }, render: { calls: 3 } }
    setPixelRatio() {} setClearColor() {} setSize() {}
    render = mocks.render
    dispose = mocks.dispose
    forceContextLoss = mocks.lose
  } }
})
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.clearAllMocks(); document.body.innerHTML = '' })
const options = () => ({ onTracking: vi.fn(), onMetrics: vi.fn(), onFailure: vi.fn() })

describe('owned rendering session', () => {
  it('renders a camera-free model and releases graphics/listeners idempotently', async () => {
    const cancel = vi.fn()
    vi.stubGlobal('requestAnimationFrame', vi.fn(() => 42))
    vi.stubGlobal('cancelAnimationFrame', cancel)
    const remove = vi.spyOn(window, 'removeEventListener')
    const container = document.createElement('div')
    const session = createSession(container, { mode: 'model', ...options() })
    await session.ready
    expect(container.querySelector('canvas')).toBeTruthy()
    session.stop(); session.stop()
    expect(mocks.dispose).toHaveBeenCalledOnce()
    expect(mocks.lose).toHaveBeenCalledOnce()
    expect(cancel).toHaveBeenCalledWith(42)
    expect(remove).toHaveBeenCalledWith('resize', expect.any(Function))
    expect(container.children.length).toBe(0)
  })
  it('stops camera tracks even when permission resolves after cancellation', async () => {
    vi.stubGlobal('isSecureContext', true)
    vi.stubGlobal('requestAnimationFrame', vi.fn())
    vi.stubGlobal('cancelAnimationFrame', vi.fn())
    let resolve!: (value: MediaStream) => void
    const getUserMedia = vi.fn(() => new Promise<MediaStream>(done => { resolve = done }))
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } })
    const stopTrack = vi.fn()
    const session = createSession(document.createElement('div'), { mode: 'camera', ...options() })
    session.stop()
    resolve({ getTracks: () => [{ stop: stopTrack }] } as unknown as MediaStream)
    await session.ready
    expect(stopTrack).toHaveBeenCalledOnce()
    expect(getUserMedia).toHaveBeenCalledWith(expect.objectContaining({ audio: false }))
    expect(mocks.dispose).toHaveBeenCalledOnce()
  })
  it('releases graphics after a camera permission error', async () => {
    vi.stubGlobal('isSecureContext', true)
    vi.stubGlobal('cancelAnimationFrame', vi.fn())
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: vi.fn().mockRejectedValue(new DOMException('', 'NotAllowedError')) } })
    const session = createSession(document.createElement('div'), { mode: 'camera', ...options() })
    await expect(session.ready).rejects.toMatchObject({ name: 'NotAllowedError' })
    expect(mocks.dispose).toHaveBeenCalledOnce()
  })
  it('announces found/lost from controller events and removes its exact listener and tracks', async () => {
    vi.stubGlobal('isSecureContext', true)
    const stopTrack = vi.fn()
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [{ stop: stopTrack }] }) } })
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
    vi.spyOn(HTMLVideoElement.prototype, 'videoWidth', 'get').mockReturnValue(640)
    vi.spyOn(HTMLVideoElement.prototype, 'videoHeight', 'get').mockReturnValue(480)
    vi.spyOn(HTMLMediaElement.prototype, 'readyState', 'get').mockReturnValue(2)
    mocks.init.mockImplementation(callback => callback())
    mocks.load.mockResolvedValue(7)
    let nextFrame!: FrameRequestCallback
    vi.stubGlobal('requestAnimationFrame', vi.fn(callback => { nextFrame = callback; return 11 }))
    vi.stubGlobal('cancelAnimationFrame', vi.fn())
    const callbacks = options()
    const container = document.createElement('div')
    const session = createSession(container, { mode: 'camera', ...callbacks })
    await session.ready
    const onMarker = mocks.add.mock.calls[0][1]
    mocks.process.mockImplementationOnce(() => onMarker({ data: { type: 0, marker: { idPatt: 7, cfPatt: .9 }, matrix: new Matrix4().toArray() } }))
    vi.spyOn(performance, 'now').mockReturnValueOnce(4000).mockReturnValueOnce(4000).mockReturnValueOnce(8000).mockReturnValueOnce(8000)
    nextFrame(4000)
    expect(callbacks.onTracking).toHaveBeenLastCalledWith(true)
    nextFrame(8000)
    expect(callbacks.onTracking).toHaveBeenLastCalledWith(false)
    session.stop()
    expect(mocks.remove).toHaveBeenCalledWith('getMarker', onMarker)
    expect(mocks.controllerDispose).toHaveBeenCalledOnce()
    expect(stopTrack).toHaveBeenCalledOnce()
    expect(container.children).toHaveLength(0)
  })
})

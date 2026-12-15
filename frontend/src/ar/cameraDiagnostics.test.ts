import { expect, it } from 'vitest'
import { cameraDiagnostics } from './cameraDiagnostics'

it('only reports allowlisted settings/capabilities, never device identity', () => {
  const track = { getSettings: () => ({ frameRate: 24, focusMode: 'continuous', deviceId: 'private-device', groupId: 'private-group' }),
    getCapabilities: () => ({ width: {min:320,max:1920},height:{min:240,max:1080},focusMode:['continuous','manual'],deviceId:'private-device' }) } as unknown as MediaStreamTrack
  const info = cameraDiagnostics(track,'1280 × 720',1280,720,960,540)
  expect(info).toMatchObject({ fps:24,focus:'continuous',processing:'960 × 540',supportedWidth:'320–1920' })
  expect(JSON.stringify(info)).not.toContain('private')
})
it('supports drivers without optional capabilities without failing capture', () => {
  const info = cameraDiagnostics({} as MediaStreamTrack,'640 × 480',640,480,640,480)
  expect(info.fps).toBeNull()
  expect(info.focusModes).toBe('No informado')
})

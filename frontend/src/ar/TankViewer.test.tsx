import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Overview } from '../api/monitoring'
import { TankViewer } from '../../labs/arjs/TankViewer'
import { createSession, type SessionOptions } from '../../labs/arjs/session'

vi.mock('../../labs/arjs/session', () => ({ createSession: vi.fn() }))
const factory = vi.mocked(createSession)
beforeEach(() => {
  vi.clearAllMocks()
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value: function(this: HTMLDialogElement) { this.setAttribute('open', '') } })
})
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals() })
function data(level: number | null = 35): Overview {
  return { data_source: 'synthetic', summary: { residential: { id: 'r', name: 'Demo' }, tanks: 1, sectors: 1, sensors: 1, sensors_with_readings: 1, open_incidents: 0, active_alerts: 0, latest_measured_at: null },
    sectors: [], tanks: [{ id: 't', sector_id: 's', name: 'Tanque demo', capacity_m3: 50 }], alerts: [], incidents: [],
    sensors: [{ id: 'l', tank_id: 't', name: 'Sensor de nivel', measurement_kind: 'level', flow_role: null, status: 'enabled', unit: '%', latest_reading: level === null ? null : { id: 'reading', sensor_id: 'l', value: level, measured_at: '2026-12-15T12:00:00Z', received_at: '2026-12-15T12:00:00Z', source: 'simulated' } }],
  }
}
const session = () => ({ ready: Promise.resolve(), stop: vi.fn(), setLevel: vi.fn(), reset: vi.fn(), zoom: vi.fn() })

it('uses dashboard values and updates the existing scene without fetch or another session', async () => {
  const engine = session()
  factory.mockReturnValue(engine)
  const fetch = vi.fn(); vi.stubGlobal('fetch', fetch)
  const original = data()
  const view = render(<TankViewer tank={original.tanks[0]} data={original} onClose={() => {}} />)
  await screen.findByText(/Arrastra con el ratón/)
  expect(factory.mock.calls[0][1]).toMatchObject({ mode: 'model', detailed: true, level: 35 })
  expect(screen.getByText('35%')).toBeTruthy()
  const updated = data(72.5)
  view.rerender(<TankViewer tank={updated.tanks[0]} data={updated} onClose={() => {}} />)
    expect(screen.getByText('72.5%')).toBeTruthy()
  expect(engine.setLevel).toHaveBeenLastCalledWith(72.5)
  expect(factory).toHaveBeenCalledOnce()
  expect(fetch).not.toHaveBeenCalled()
})

it('routes reset and accessible zoom controls to the owned model and closes', async () => {
  const trigger = document.createElement('button'); document.body.append(trigger); trigger.focus()
  const engine = session(); factory.mockReturnValue(engine)
  const close = vi.fn(); const fixture = data()
  const view = render(<TankViewer tank={fixture.tanks[0]} data={fixture} onClose={close} />)
  await screen.findByText(/Arrastra con el ratón/)
  fireEvent.click(screen.getByText('Restablecer perspectiva'))
  fireEvent.click(screen.getByText('Acercar')); fireEvent.click(screen.getByText('Alejar'))
  expect(engine.reset).toHaveBeenCalledOnce()
  expect(engine.zoom.mock.calls).toEqual([[.8], [1.25]])
  fireEvent.click(screen.getByLabelText('Cerrar visor')); expect(close).toHaveBeenCalledOnce()
  view.unmount(); expect(engine.stop).toHaveBeenCalledOnce()
  expect(document.activeElement).toBe(trigger)
  trigger.remove()
})

it.each(['NotAllowedError', 'NotReadableError'])('returns from %s to a camera-free model', async name => {
  const model = session(), camera = session(), restored = session()
  factory.mockReturnValueOnce(model).mockImplementationOnce(() => ({ ...camera, ready: Promise.reject(new DOMException('secret internal message', name)) })).mockReturnValueOnce(restored)
  const fixture = data()
  render(<TankViewer tank={fixture.tanks[0]} data={fixture} onClose={() => {}} />)
  await screen.findByText(/Arrastra con el ratón/)
  fireEvent.click(screen.getByText('Activar realidad aumentada'))
  expect((await screen.findByRole('alert')).textContent).not.toContain('secret internal')
  expect(factory.mock.calls[1][1]).toMatchObject({ mode: 'camera', facingMode: 'user' })
  expect(model.stop).toHaveBeenCalledOnce()
  fireEvent.click(screen.getByText('Volver a 3D sin cámara'))
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
  expect(camera.stop).toHaveBeenCalledOnce()
  expect(factory.mock.calls[2][1].mode).toBe('model')
})

it('shows unknown levels without inventing a reading and isolates tank alerts', async () => {
  factory.mockReturnValue(session()); const fixture = data(null)
  fixture.alerts.push({ id: 'foreign', sensor_id: 'other', severity: 'critical', message: 'Foreign alert', opened_at: '2026-12-15T12:00:00Z', closed_at: null })
  render(<TankViewer tank={fixture.tanks[0]} data={fixture} onClose={() => {}} />)
  await screen.findByText(/Arrastra con el ratón/)
  expect(screen.queryByText('0%')).toBeNull()
  expect(screen.queryByText('Foreign alert')).toBeNull()
  expect(screen.getByText('Sin alertas activas para este tanque.')).toBeTruthy()
})

it('ignores pending camera completion after closing the viewer', async () => {
  let resolve!: () => void
  const camera = session()
  factory.mockReturnValueOnce(session()).mockReturnValueOnce({ ...camera, ready: new Promise<void>(done => { resolve = done }) })
  const fixture = data(); const view = render(<TankViewer tank={fixture.tanks[0]} data={fixture} onClose={() => {}} />)
  await screen.findByText(/Arrastra con el ratón/)
  fireEvent.click(screen.getByText('Activar realidad aumentada'))
  view.unmount()
  await act(async () => resolve())
  expect(camera.stop).toHaveBeenCalledOnce()
})

it('keeps marker downloads visible, diagnostics closed, and does not restart 3D when preparing a profile', async () => {
  factory.mockReturnValue(session()); const fixture = data()
  render(<TankViewer tank={fixture.tanks[0]} data={fixture} onClose={() => {}} />)
  await screen.findByText(/Arrastra con el ratón/)
  expect(screen.getByText('Abrir e imprimir marcadores').getAttribute('href')).toBe('/ar-assets/print.html')
  expect(screen.getByText('Descargar marcador seleccionado').hasAttribute('download')).toBe(true)
  expect(screen.getByText('Diagnóstico técnico de RA (opcional)').closest('details')?.open).toBe(false)
  fireEvent.change(screen.getByLabelText('Captura y procesamiento'), {target:{value:'hd960'}})
  fireEvent.change(screen.getByLabelText('Marcador'), {target:{value:'hiro'}})
  expect(factory).toHaveBeenCalledOnce()
})

it('starts the chosen camera profile and distinguishes searching, found and lost', async () => {
  factory.mockReturnValue(session()); const fixture = data()
  render(<TankViewer tank={fixture.tanks[0]} data={fixture} onClose={() => {}} />)
  await screen.findByText(/Arrastra con el ratón/)
  fireEvent.change(screen.getByLabelText('Captura y procesamiento'), {target:{value:'hd960'}})
  fireEvent.click(screen.getByText('Activar realidad aumentada'))
  await screen.findByText('Buscando marcador. Encúadralo completo.')
  const options = factory.mock.calls[1][1]
  expect(options).toMatchObject({captureProfile:'hd960',marker:'sharp'})
  act(() => options.onTrackingState?.('detected'))
  expect(screen.getByRole('status').textContent).toBe('Marcador detectado.')
  act(() => options.onTrackingState?.('lost'))
  expect(screen.getByRole('status').textContent).toContain('Marcador perdido')
})

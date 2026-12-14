import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { IncidentPanel } from './IncidentPanel'
import type { IncidentDetail, Overview } from '../api/monitoring'

vi.mock('./LeafletMap', () => ({ LeafletMap: ({ onPick }: { onPick: (lat: number, lng: number) => void }) => <button type="button" onClick={() => onPick(15.502, -88.032)}>Elegir ubicación ficticia</button> }))
const data = { sectors: [{ id: 'sector', name: 'Sector demo' }], tanks: [], incidents: [] } as unknown as Overview
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs() })
it('does not promise recovery for an older backend without SQLite confirmation', () => {
  const props = { data, context: {}, selectedId: '', refreshKey: 0, onSelect: vi.fn(), onChange: vi.fn() }
  const view = render(<IncidentPanel {...props} />)
  expect(screen.getByText(/Este backend anterior no confirma persistencia/)).toBeTruthy()
  view.rerender(<IncidentPanel {...props} data={{ ...data, incident_storage: 'sqlite' }} />)
  expect(screen.getByText(/Reportes, fotos e historial confirmados se guardan en SQLite/)).toBeTruthy()
  expect(screen.getByText('Guardado local')).toBeTruthy()
})
function setup() {
  const request = vi.fn()
  vi.stubGlobal('fetch', request)
  vi.stubEnv('VITE_API_BASE_URL', 'http://127.0.0.1:8000')
  render(<IncidentPanel data={data} context={{}} selectedId="" refreshKey={0} onSelect={vi.fn()} onChange={vi.fn()} />)
  fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Reporte sintético' } })
  fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Descripción ficticia de una revisión pendiente.' } })
  return request
}
it('requires a location, rejects oversized files and keeps the draft on API failure', async () => {
  const request = setup()
  fireEvent.click(screen.getByRole('button', { name: 'Crear reporte' }))
  expect(screen.getByRole('alert').textContent).toContain('Selecciona una ubicación')
  expect(request).not.toHaveBeenCalled()
  fireEvent.change(screen.getByLabelText(/Fotografía opcional/), { target: { files: [new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' })] } })
  expect(screen.getByRole('alert').textContent).toContain('hasta 2 MiB')
  fireEvent.click(screen.getByText('Elegir ubicación ficticia'))
  request.mockResolvedValue({ ok: false })
  fireEvent.click(screen.getByRole('button', { name: 'Crear reporte' }))
  await screen.findByText(/No se confirmó el reporte/)
  expect((screen.getByLabelText('Título') as HTMLInputElement).value).toBe('Reporte sintético')
})
it('previews, removes and replaces an optional photo without sending it before submit', async () => {
  const request = setup()
  const input = screen.getByLabelText(/Fotografía opcional/)
  fireEvent.change(input, { target: { files: [new File(['synthetic-preview'], 'demo.png', { type: 'image/png' })] } })
  await screen.findByAltText('Vista previa de la fotografía seleccionada')
  fireEvent.click(screen.getByRole('button', { name: 'Quitar fotografía' }))
  expect(screen.queryByAltText('Vista previa de la fotografía seleccionada')).toBeNull()
  fireEvent.change(input, { target: { files: [new File(['replacement'], 'replacement.jpg', { type: 'image/jpeg' })] } })
  await waitFor(() => expect(screen.getByAltText('Vista previa de la fotografía seleccionada').getAttribute('src')).toContain('data:image/jpeg'))
  expect(request).not.toHaveBeenCalled()
})

it.each([false, true])('reuses the idempotency key after a lost response, with photo=%s', async withPhoto => {
  const request = setup()
  fireEvent.click(screen.getByText('Elegir ubicación ficticia'))
  if (withPhoto) {
    fireEvent.change(screen.getByLabelText(/Fotografía opcional/), { target: { files: [new File(['synthetic-only'], 'demo.png', { type: 'image/png' })] } })
    await screen.findByAltText('Vista previa de la fotografía seleccionada')
  }
  request.mockRejectedValueOnce(new Error('response lost')).mockResolvedValue({ ok: true, headers: new Headers({ 'X-AquaSmart-Source': 'local' }), json: async () => ({ id: 'replayed' }) })
  fireEvent.click(screen.getByRole('button', { name: 'Crear reporte' }))
  await screen.findByText(/No se confirmó el reporte/)
  fireEvent.click(screen.getByRole('button', { name: 'Crear reporte' }))
  await screen.findByText('Reporte creado. Puedes consultar su seguimiento.')
  const first = request.mock.calls[0][1] as RequestInit
  const second = request.mock.calls[1][1] as RequestInit
  const key = new Headers(first.headers).get('Idempotency-Key')
  expect(key).toMatch(/^[0-9a-f-]{36}$/)
  expect(new Headers(second.headers).get('Idempotency-Key')).toBe(key)
  expect(second.body).toBe(first.body)
})

it('uses a new idempotency key when the submitted content changes after failure', async () => {
  const request = setup()
  request.mockRejectedValue(new Error('response lost'))
  fireEvent.click(screen.getByText('Elegir ubicación ficticia'))
  fireEvent.click(screen.getByRole('button', { name: 'Crear reporte' }))
  await screen.findByText(/No se confirmó el reporte/)
  fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Otro reporte sintético' } })
  fireEvent.click(screen.getByRole('button', { name: 'Crear reporte' }))
  await waitFor(() => expect(request).toHaveBeenCalledTimes(2))
  const keys = request.mock.calls.map(([, options]) => new Headers((options as RequestInit).headers).get('Idempotency-Key'))
  expect(keys[0]).toBeTruthy()
  expect(keys[1]).not.toBe(keys[0])
})

it('does not reuse a confirmed key for a later intentional submission', async () => {
  const request = setup()
  request.mockResolvedValue({ ok: true, headers: new Headers({ 'X-AquaSmart-Source': 'local' }), json: async () => ({ id: 'confirmed' }) })
  fireEvent.click(screen.getByText('Elegir ubicación ficticia'))
  fireEvent.click(screen.getByRole('button', { name: 'Crear reporte' }))
  await screen.findByText('Reporte creado. Puedes consultar su seguimiento.')
  fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Reporte sintético' } })
  fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Descripción ficticia de una revisión pendiente.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Crear reporte' }))
  await waitFor(() => expect(request).toHaveBeenCalledTimes(2))
  const keys = request.mock.calls.map(([, options]) => new Headers((options as RequestInit).headers).get('Idempotency-Key'))
  expect(keys[1]).not.toBe(keys[0])
})

function incident(id: string): IncidentDetail {
  return { id, title: `Incidente ${id}`, sector_id: 'sector', tank_id: null, description: `Descripción de ${id}`,
    status: 'open', created_at: '2026-12-10T18:00:00Z', latitude: 15.502, longitude: -88.032, history: [] }
}
function detailResponse(value: IncidentDetail) {
  return { ok: true, headers: new Headers({ 'X-AquaSmart-Source': 'local' }), json: async () => value }
}
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: Error) => void
  const promise = new Promise<T>((accept, fail) => { resolve = accept; reject = fail })
  return { promise, resolve, reject }
}
function detailProps() {
  vi.stubEnv('VITE_API_BASE_URL', 'http://127.0.0.1:8000')
  return { data: { ...data, incidents: [incident('A'), incident('B')] }, context: {}, selectedId: 'A', refreshKey: 0, onSelect: vi.fn(), onChange: vi.fn() }
}

it('shows initial loading until the selected incident becomes available', async () => {
  const pending = deferred<ReturnType<typeof detailResponse>>()
  vi.stubGlobal('fetch', vi.fn(() => pending.promise))
  render(<IncidentPanel {...detailProps()} />)
  expect(screen.getByText('Cargando detalle…')).toBeTruthy()
  await act(async () => pending.resolve(detailResponse(incident('A'))))
  expect(screen.getByRole('heading', { name: 'Incidente A' })).toBeTruthy()
  expect(screen.queryByText('Cargando detalle…')).toBeNull()
})

it('ends loading after failure without prior data and clears the error on successful recovery', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(detailResponse(incident('A'))))
  const props = detailProps()
  const view = render(<IncidentPanel {...props} />)
  await screen.findByRole('alert')
  expect(screen.queryByText('Cargando detalle…')).toBeNull()
  expect(screen.getByText('Detalle no disponible. Usa Actualizar para reintentar.')).toBeTruthy()
  view.rerender(<IncidentPanel {...props} refreshKey={1} />)
  await screen.findByRole('heading', { name: 'Incidente A' })
  expect(screen.queryByRole('alert')).toBeNull()
})

it('keeps prior information on refresh failure and recovers without the stale error', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(detailResponse(incident('A'))).mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue(detailResponse({ ...incident('A'), description: 'Información recuperada' })))
  const props = detailProps()
  const view = render(<IncidentPanel {...props} />)
  await screen.findByRole('heading', { name: 'Incidente A' })
  view.rerender(<IncidentPanel {...props} refreshKey={1} />)
  expect((await screen.findByRole('alert')).textContent).toContain('Se conserva el último detalle disponible')
  expect(screen.getByRole('heading', { name: 'Incidente A' })).toBeTruthy()
  expect(screen.queryByText('Cargando detalle…')).toBeNull()
  view.rerender(<IncidentPanel {...props} refreshKey={2} />)
  await screen.findByText('Información recuperada')
  expect(screen.queryByRole('alert')).toBeNull()
})

it.each(['resolve', 'reject'] as const)('ignores obsolete detail requests that %s after selecting another incident', async outcome => {
  const old = deferred<ReturnType<typeof detailResponse>>()
  vi.stubGlobal('fetch', vi.fn().mockImplementationOnce(() => old.promise).mockResolvedValue(detailResponse(incident('B'))))
  const props = detailProps()
  const view = render(<IncidentPanel {...props} />)
  view.rerender(<IncidentPanel {...props} selectedId="B" />)
  await screen.findByRole('heading', { name: 'Incidente B' })
  await act(async () => { if (outcome === 'resolve') old.resolve(detailResponse(incident('A'))); else old.reject(new Error('obsolete')) })
  expect(screen.getByRole('heading', { name: 'Incidente B' })).toBeTruthy()
  expect(screen.queryByRole('heading', { name: 'Incidente A' })).toBeNull()
  expect(screen.queryByRole('alert')).toBeNull()
})

it('does not replace the current incident when an earlier status command completes', async () => {
  const old = deferred<ReturnType<typeof detailResponse>>()
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(detailResponse(incident('A'))).mockImplementationOnce(() => old.promise)
    .mockResolvedValue(detailResponse(incident('B'))))
  const props = detailProps()
  const view = render(<IncidentPanel {...props} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Marcar en progreso' }))
  view.rerender(<IncidentPanel {...props} selectedId="B" />)
  await screen.findByRole('heading', { name: 'Incidente B' })
  await act(async () => old.resolve(detailResponse({ ...incident('A'), status: 'in_progress' })))
  expect(screen.getByRole('heading', { name: 'Incidente B' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Marcar en progreso' })).toBeTruthy()
})

it('does not let an older read overwrite a confirmed status change', async () => {
  const old = deferred<ReturnType<typeof detailResponse>>()
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(detailResponse(incident('A'))).mockImplementationOnce(() => old.promise)
    .mockResolvedValue(detailResponse({ ...incident('A'), status: 'in_progress' })))
  const props = detailProps()
  const view = render(<IncidentPanel {...props} />)
  await screen.findByRole('heading', { name: 'Incidente A' })
  view.rerender(<IncidentPanel {...props} refreshKey={1} />)
  fireEvent.click(screen.getByRole('button', { name: 'Marcar en progreso' }))
  await screen.findByRole('button', { name: 'Marcar resuelto' })
  await act(async () => old.resolve(detailResponse(incident('A'))))
  expect(screen.getByRole('button', { name: 'Marcar resuelto' })).toBeTruthy()
})

it('finishes loading when a detail request times out', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', vi.fn((_url: string, options: RequestInit) => new Promise((_resolve, reject) => {
    options.signal?.addEventListener('abort', () => reject(new Error('aborted')))
  })))
  render(<IncidentPanel {...detailProps()} />)
  await act(async () => { await vi.advanceTimersByTimeAsync(8000) })
  expect(screen.getByRole('alert').textContent).toContain('No se pudo cargar el detalle')
  expect(screen.queryByText('Cargando detalle…')).toBeNull()
})

it('does not cancel a pending detail read on periodic refresh', async () => {
  const pending = deferred<ReturnType<typeof detailResponse>>()
  const request = vi.fn(() => pending.promise)
  vi.stubGlobal('fetch', request)
  const props = detailProps()
  const view = render(<IncidentPanel {...props} />)
  view.rerender(<IncidentPanel {...props} refreshKey={1} />)
  view.rerender(<IncidentPanel {...props} refreshKey={2} />)
  expect(request).toHaveBeenCalledTimes(1)
  await act(async () => pending.resolve(detailResponse(incident('A'))))
  expect(screen.getByRole('heading', { name: 'Incidente A' })).toBeTruthy()
})

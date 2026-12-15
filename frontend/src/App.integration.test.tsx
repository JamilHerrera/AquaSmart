import { cleanup, render, screen, waitFor, fireEvent } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from './App'

vi.mock('./components/LeafletMap', () => ({ LeafletMap: () => <div>Leaflet se verifica en su prueba independiente</div> }))
const live = import.meta.env.VITE_LIVE_TEST === 'true'
async function reset() {
  if (!live) return
  await fetch(`${import.meta.env.VITE_API_BASE_URL}/monitoring/simulation`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'reset' }),
  })
}
beforeEach(reset)
afterEach(async () => { cleanup(); await reset() })

it.skipIf(!live)('retries a real committed report with the same key after losing its response', async () => {
  const originalFetch = globalThis.fetch
  const baseUrl = import.meta.env.VITE_API_BASE_URL
  const before = await (await originalFetch(`${baseUrl}/monitoring/overview`)).json()
  let lostReportId = ''
  const keys: string[] = []
  vi.stubGlobal('fetch', async (...args: Parameters<typeof fetch>) => {
    const [url, options] = args
    const response = await originalFetch(...args)
    if (String(url).endsWith('/monitoring/incidents') && options?.method === 'POST') {
      keys.push(new Headers(options.headers).get('Idempotency-Key') || '')
      if (!lostReportId) {
        lostReportId = (await response.clone().json()).id
        throw new Error('Synthetic response loss after real COMMIT')
      }
    }
    return response
  })
  try {
    render(<App />)
    await screen.findByText('15%', {}, { timeout: 10000 })
    fireEvent.click(screen.getAllByRole('button', { name: 'Reportar incidente →' })[0])
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Reintento idempotente sintético' } })
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Reporte sintético cuya primera confirmación se descarta.' } })
    const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAI0lEQVR4nGNkYPjPQApgIkk1w6gG4gATkergYFQDMYDkUAIAPjABH26QQDYAAAAASUVORK5CYII='), character => character.charCodeAt(0))
    fireEvent.change(screen.getByLabelText(/Fotografía opcional/), { target: { files: [new File([png], 'synthetic.png', { type: 'image/png' })] } })
    // FileReader competes with the complete suite on CI; keep the real preview
    // assertion, using the same bounded IO budget as the surrounding HTTP checks.
    await screen.findByAltText('Vista previa de la fotografía seleccionada', {}, { timeout: 10000 })
    fireEvent.click(screen.getByRole('button', { name: 'Crear reporte' }))
    await screen.findByText(/No se confirmó el reporte/, {}, { timeout: 10000 })
    fireEvent.click(screen.getByRole('button', { name: 'Crear reporte' }))
    await screen.findByText('Reporte creado. Puedes consultar su seguimiento.', {}, { timeout: 10000 })
    expect(keys).toHaveLength(2)
    expect(keys[0]).toBeTruthy()
    expect(keys[1]).toBe(keys[0])
    const after = await (await originalFetch(`${baseUrl}/monitoring/overview`)).json()
    expect(after.incidents.length).toBe(before.incidents.length + 1)
    expect(after.incidents.find((item: { id: string }) => item.id === lostReportId).has_photo).toBe(true)
    expect((await originalFetch(`${baseUrl}/monitoring/incidents/${lostReportId}/photo`)).status).toBe(200)
  } finally {
    vi.unstubAllGlobals()
  }
}, 25000)
it.skipIf(import.meta.env.VITE_LIVE_TEST !== 'true')(
  'renders the real FastAPI seed and changes history without mocking fetch',
  async () => {
    render(<App />)
    await screen.findByText('15%', {}, { timeout: 10000 })
    expect(screen.getAllByRole('meter')).toHaveLength(3)
    expect(screen.getByText('Residencial Demo Aqua')).toBeTruthy()
    await screen.findByText('6 muestras · %')
    fireEvent.change(screen.getByRole('combobox', { name: 'Sensor' }), {
      target: { value: '40000000-0000-4000-8000-000000000033' },
    })
    await screen.findByText('Este sensor no tiene muestras en la demostración.')
    fireEvent.click(screen.getByRole('button', { name: 'Actualizar' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Actualizar' }).hasAttribute('disabled')).toBe(false))
    expect(screen.getByText('15%')).toBeTruthy()
  }, 15000,
)

it.skipIf(!live)('runs real IoT scenarios, detects alerts, updates the map and resets', async () => {
  render(<App />)
  await screen.findByText('15%', {}, { timeout: 10000 })
  const scenario = await screen.findByRole('combobox', { name: 'Escenario IoT' })
  await waitFor(() => expect(screen.getByRole('button', { name: 'Iniciar simulación' }).hasAttribute('disabled')).toBe(false))
  fireEvent.change(scenario, { target: { value: 'low_level' } })
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar simulación' }))
  await screen.findByText('12%', {}, { timeout: 5000 })
  await screen.findByText('Tanque · Alerta crítica', {}, { timeout: 5000 })
  fireEvent.change(scenario, { target: { value: 'leak' } })
  fireEvent.click(screen.getByRole('button', { name: 'Aplicar escenario' }))
  await screen.findByText(/Simulación: desequilibrio salida−entrada/, {}, { timeout: 10000 })
  await screen.findAllByText('Tanque · Advertencia')
  fireEvent.change(scenario, { target: { value: 'offline' } })
  fireEvent.click(screen.getByRole('button', { name: 'Aplicar escenario' }))
  await screen.findByText('Sin comunicación', {}, { timeout: 12000 })
  fireEvent.click(screen.getByRole('button', { name: 'Pausar simulación' }))
  await screen.findByText('Pausada')
  fireEvent.click(screen.getByRole('button', { name: 'Restablecer escenario' }))
  await screen.findByText('15%', {}, { timeout: 5000 })
}, 35000)

it.skipIf(!live)('creates a report from an alert with a synthetic photo and resolves it through FastAPI', async () => {
  render(<App />)
  await screen.findByText('15%', {}, { timeout: 10000 })
  fireEvent.click(screen.getAllByRole('button', { name: 'Reportar incidente →' })[0])
  fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Revisión demostrativa del tanque' } })
  fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Evidencia sintética para inspección humana del sistema.' } })
  const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAI0lEQVR4nGNkYPjPQApgIkk1w6gG4gATkergYFQDMYDkUAIAPjABH26QQDYAAAAASUVORK5CYII='), character => character.charCodeAt(0))
  fireEvent.change(screen.getByLabelText(/Fotografía opcional/), { target: { files: [new File([png], 'synthetic.png', { type: 'image/png' })] } })
  await screen.findByAltText('Vista previa de la fotografía seleccionada')
  fireEvent.click(screen.getByRole('button', { name: 'Crear reporte' }))
  await screen.findByText('Reporte creado. Puedes consultar su seguimiento.', {}, { timeout: 10000 })
  await screen.findByAltText('Evidencia sintética del incidente')
  fireEvent.click(await screen.findByRole('button', { name: 'Marcar en progreso' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Marcar resuelto' }))
  await waitFor(() => expect(document.querySelector('.status-history')?.textContent).toContain('Resuelto'))
  const overview = await (await fetch(`${import.meta.env.VITE_API_BASE_URL}/monitoring/overview`)).json()
  const report = overview.incidents.find((item: { title: string }) => item.title === 'Revisión demostrativa del tanque')
  expect(report.status).toBe('resolved')
  expect(report.has_photo).toBe(true)
  const points = await (await fetch(`${import.meta.env.VITE_API_BASE_URL}/monitoring/map`)).json()
  expect(points.find((item: { id: string }) => item.id === report.id).status).toBe('normal')
  await reset()
  const detail = await (await fetch(`${import.meta.env.VITE_API_BASE_URL}/monitoring/incidents/${report.id}`)).json()
  expect(detail.history.map((event: { status: string }) => event.status)).toEqual(['open', 'in_progress', 'resolved'])
  expect((await fetch(`${import.meta.env.VITE_API_BASE_URL}/monitoring/incidents/${report.id}/photo`)).status).toBe(200)
}, 20000)

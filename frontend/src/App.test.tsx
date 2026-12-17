import { cleanup, render, screen, waitFor, fireEvent } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from './App'
import type { Overview } from './api/monitoring'

vi.mock('./components/LeafletMap', () => ({ LeafletMap: () => <div>Fondo cartográfico de prueba</div> }))

const simulationState = { running: false, scenario: 'normal', tick_count: 0, interval_seconds: 2, last_error: null,
  rules: { low_level_percent: 20, recovery_level_percent: 25, outlet_threshold_lpm: 18,
    imbalance_threshold_lpm: 8, imbalance_ticks: 3, offline_seconds: 6 } }

const firstSensor = '40000000-0000-4000-8000-000000000011'
const emptySensor = '40000000-0000-4000-8000-000000000033'
const measuredAt = '2026-12-10T18:00:25Z'
const reading = { id: 'reading-1', sensor_id: firstSensor, value: 15, measured_at: measuredAt, received_at: measuredAt, source: 'simulated' as const }
function overview(): Overview {
  return {
    data_source: 'synthetic',
    summary: { residential: { id: 'residential', name: 'Residencial de prueba' }, sectors: 1, tanks: 1,
      sensors: 2, sensors_with_readings: 1, open_incidents: 0, active_alerts: 1, latest_measured_at: measuredAt },
    sectors: [{ id: 'sector', name: 'Sector de prueba' }],
    tanks: [{ id: 'tank', sector_id: 'sector', name: 'Tanque de prueba', capacity_m3: 50 }],
    sensors: [
      { id: firstSensor, tank_id: 'tank', name: 'Nivel', measurement_kind: 'level', flow_role: null, status: 'enabled', unit: '%', latest_reading: reading },
      { id: emptySensor, tank_id: 'tank', name: 'Caudal de salida', measurement_kind: 'flow', flow_role: 'outlet', status: 'enabled', unit: 'L/min', latest_reading: null },
    ],
    alerts: [{ id: 'alert', sensor_id: firstSensor, severity: 'critical', message: 'Alerta sintética de prueba', opened_at: measuredAt, closed_at: null }],
    incidents: [],
  }
}
function response(body: unknown, source = 'local') {
  return { ok: true, headers: new Headers({ 'X-AquaSmart-Source': source }), json: async () => body }
}
function mockApi(data = overview()) {
  return vi.fn().mockImplementation(async (url: string) => {
    if (url.endsWith('/overview')) return response(data)
    if (url.endsWith('/simulation')) return response(simulationState)
    if (url.endsWith('/map')) return response([])
    const sensorId = url.includes(emptySensor) ? emptySensor : firstSensor
    return response({ data_source: 'synthetic', sensor_id: sensorId, unit: sensorId === firstSensor ? '%' : 'L/min',
      items: sensorId === firstSensor ? [reading] : [], has_more: false })
  })
}
beforeEach(() => vi.stubEnv('VITE_API_BASE_URL', 'http://127.0.0.1:8000'))
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.unstubAllEnvs() })

it('renders API values, demo identity, levels, alerts and chart', async () => {
  const request = mockApi()
  vi.stubGlobal('fetch', request)
  render(<App />)
  expect(screen.getByText('Modo demostrativo')).toBeTruthy()
  await screen.findByText('15%')
  expect(screen.getByText('Alerta sintética de prueba')).toBeTruthy()
  expect(screen.getByRole('meter', { name: 'Nivel de Tanque de prueba' }).getAttribute('aria-valuenow')).toBe('15')
  expect(await screen.findByRole('img', { name: 'Historial de mediciones en %' })).toBeTruthy()
  expect(screen.getByRole('link', { name: /Acerca de AquaSmart/ }).getAttribute('href')).toBe('/portal.html')
  expect(request).toHaveBeenCalledWith('http://127.0.0.1:8000/monitoring/overview', expect.objectContaining({ signal: expect.any(AbortSignal) }))
})

it('collapses and expands desktop navigation without removing accessible links', async () => {
  vi.stubGlobal('fetch', mockApi())
  const view = render(<App />)
  await screen.findByText('15%')
  fireEvent.click(screen.getByRole('button', { name: 'Contraer menú lateral' }))
  expect(view.container.querySelector('.app-layout.is-collapsed')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Expandir menú lateral' }).getAttribute('aria-expanded')).toBe('false')
  expect(screen.getByRole('link', { name: 'Mapa interactivo' }).getAttribute('href')).toBe('#map')
  fireEvent.click(screen.getByRole('button', { name: 'Expandir menú lateral' }))
  expect(view.container.querySelector('.app-layout.is-collapsed')).toBeNull()
})

it('rounds visible sensor values while preserving the precise tank meter value', async () => {
  const data = overview()
  data.sensors[0].latest_reading = { ...reading, value: 65.123456 }
  vi.stubGlobal('fetch', mockApi(data))
  render(<App />)
  await screen.findByText('65.1%')
  expect(screen.getByRole('meter').getAttribute('aria-valuenow')).toBe('65.123456')
  expect(screen.getByRole('meter').getAttribute('aria-valuetext')).toBe('65.1%')
  expect(screen.getByText('65.1')).toBeTruthy()
})

it('shows loading without fabricated metrics', () => {
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
  render(<App />)
  expect(screen.getByRole('status').textContent).toContain('Cargando datos')
  expect(screen.queryByRole('meter')).toBeNull()
})

it('recovers from a failed overview when refreshing', async () => {
  const request = mockApi().mockRejectedValueOnce(new Error('offline'))
  vi.stubGlobal('fetch', request)
  render(<App />)
  expect((await screen.findByRole('alert')).textContent).toContain('No se pudieron cargar')
  fireEvent.click(screen.getByRole('button', { name: 'Actualizar' }))
  await screen.findByText('15%')
  expect(screen.queryByText('No se pudieron cargar los datos.')).toBeNull()
})

it('keeps the previous data visible when a refresh fails', async () => {
  const request = mockApi()
  vi.stubGlobal('fetch', request)
  render(<App />)
  await screen.findByText('15%')
  request.mockImplementation(async (url: string) => {
    if (url.endsWith('/overview')) throw new Error('offline')
    if (url.endsWith('/simulation')) return response(simulationState)
    if (url.endsWith('/map')) return response([])
    return response({ data_source: 'synthetic', sensor_id: firstSensor, unit: '%', items: [reading], has_more: false })
  })
  fireEvent.click(screen.getByRole('button', { name: 'Actualizar' }))
  await waitFor(() => expect(screen.getAllByRole('alert').some(item => item.textContent?.includes('Se conservan'))).toBe(true))
  expect(screen.getByText('15%')).toBeTruthy()
})

it('switches the history sensor and shows a genuine empty state', async () => {
  vi.stubGlobal('fetch', mockApi())
  render(<App />)
  await screen.findByRole('img', { name: 'Historial de mediciones en %' })
  fireEvent.change(screen.getByRole('combobox', { name: 'Sensor' }), { target: { value: emptySensor } })
  expect(await screen.findByText('Este sensor no tiene muestras en la demostración.')).toBeTruthy()
  expect(screen.queryByRole('img')).toBeNull()
})

it('handles a failed history independently of the overview', async () => {
  const request = mockApi()
  request.mockImplementation(async (url: string) => {
    if (url.endsWith('/overview')) return response(overview())
    if (url.endsWith('/simulation')) return response(simulationState)
    if (url.endsWith('/map')) return response([])
    throw new Error('history unavailable')
  })
  vi.stubGlobal('fetch', request)
  render(<App />)
  expect((await screen.findByRole('alert')).textContent).toContain('No se pudo cargar el historial')
  expect(screen.getByText('15%')).toBeTruthy()
})

it('renders empty sections without inventing measurements', async () => {
  const data = overview()
  data.tanks = []; data.sensors = []; data.alerts = []; data.incidents = []
  data.summary.tanks = 0; data.summary.sensors = 0; data.summary.active_alerts = 0
  vi.stubGlobal('fetch', mockApi(data))
  render(<App />)
  await screen.findByText('No hay tanques registrados.')
  expect(screen.getByText('No hay sensores registrados.')).toBeTruthy()
  expect(screen.getByText('No hay alertas activas.')).toBeTruthy()
  expect(screen.getByText('No hay incidentes registrados.')).toBeTruthy()
})

it('rejects malformed or nonlocal responses', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(overview(), 'remote')))
  render(<App />)
  expect((await screen.findByRole('alert')).textContent).toContain('No se pudieron cargar')
  expect(screen.queryByRole('meter')).toBeNull()
})

it('rejects a malformed overview contract', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ summary: {} })))
  render(<App />)
  await screen.findByRole('alert')
  expect(screen.queryByRole('meter')).toBeNull()
})

it('opens and closes the mobile navigation', async () => {
  vi.stubGlobal('fetch', mockApi())
  render(<App />)
  await screen.findByText('15%')
  const menu = screen.getByRole('button', { name: 'Abrir navegación' })
  fireEvent.click(menu)
  expect(menu.getAttribute('aria-expanded')).toBe('true')
  fireEvent.click(screen.getByRole('link', { name: 'Sensores' }))
  expect(menu.getAttribute('aria-expanded')).toBe('false')
})

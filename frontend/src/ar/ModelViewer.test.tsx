import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Overview } from '../api/monitoring'
import { TankViewer } from './TankViewer'
import { createSession } from './modelSession'

vi.mock('./modelSession', () => ({ createSession: vi.fn() }))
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
it('connects model selection and accessible selection to live backend data and clears a changed tank',async()=>{
  const engine={...session(),selectSensor:vi.fn()};factory.mockReturnValue(engine)
  const original=data(0),view=render(<TankViewer tank={original.tanks[0]} data={original} onClose={()=>{}} />)
  await screen.findByText(/Arrastra con el ratón/)
  act(()=>factory.mock.calls[0][1].onSensorSelect?.('level'))
  expect(screen.getByText('Seleccionado: Sensor de nivel.')).toBeTruthy()
  expect(screen.getByRole('region',{name:'Sensor seleccionado'}).textContent).toContain('0')
  view.rerender(<TankViewer tank={original.tanks[0]} data={data(65)} onClose={()=>{}} />)
  expect(screen.getByRole('region',{name:'Sensor seleccionado'}).textContent).toContain('65')
  fireEvent.click(screen.getByRole('button',{name:'Deseleccionar sensor'}));expect(engine.selectSensor).toHaveBeenLastCalledWith(null)
  fireEvent.click(screen.getByRole('button',{name:'Sensor de nivel'}));expect(engine.selectSensor).toHaveBeenLastCalledWith('level')
  const old=factory.mock.calls[0][1].onSensorSelect
  view.rerender(<TankViewer tank={{...original.tanks[0],id:'another-tank'}} data={original} onClose={()=>{}} />)
  act(()=>old?.('level'))
  expect(screen.queryByText('Seleccionado: Sensor de nivel.')).toBeNull()
})
it('changes visual mode on the owned session without recreating the viewer', async () => {
  const engine={...session(),setViewMode:vi.fn()};factory.mockReturnValue(engine)
  const original=data();render(<TankViewer tank={original.tanks[0]} data={original} onClose={()=>{}} />)
  await screen.findByText(/Arrastra con el ratón/)
  fireEvent.click(screen.getByRole('button',{name:'Exterior'}));expect(engine.setViewMode).toHaveBeenLastCalledWith('exterior')
  fireEvent.click(screen.getByRole('button',{name:'Sensores'}));expect(engine.setViewMode).toHaveBeenLastCalledWith('sensors')
  expect(factory).toHaveBeenCalledOnce()
})

it('uses dashboard values and updates the existing scene without fetch or another session', async () => {
  const engine = session()
  factory.mockReturnValue(engine)
  const fetch = vi.fn(); vi.stubGlobal('fetch', fetch)
  const original = data()
  const view = render(<TankViewer tank={original.tanks[0]} data={original} onClose={() => {}} />)
  await screen.findByText(/Arrastra con el ratón/)
  expect(factory.mock.calls[0][1]).toMatchObject({ level: 35 })
  expect(screen.getByText('35%')).toBeTruthy()
  const updated = data(72.5)
  view.rerender(<TankViewer tank={updated.tanks[0]} data={updated} onClose={() => {}} />)
    expect(screen.getByText('72.5%')).toBeTruthy()
  expect(engine.setLevel).toHaveBeenLastCalledWith(72.5)
  expect(factory).toHaveBeenCalledOnce()
  expect(fetch).not.toHaveBeenCalled()
})


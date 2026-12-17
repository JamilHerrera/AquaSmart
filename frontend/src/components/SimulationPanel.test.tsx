import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { SimulationPanel } from './SimulationPanel'

const baseline = { running: false, scenario: 'normal', tick_count: 0, interval_seconds: 2, last_error: null,
  rules: { low_level_percent: 20, recovery_level_percent: 25, outlet_threshold_lpm: 18,
    imbalance_threshold_lpm: 8, imbalance_ticks: 3, offline_seconds: 6 } }
beforeEach(() => vi.stubEnv('VITE_API_BASE_URL', 'http://127.0.0.1:8000'))
it('shares the existing running state with viewers without an extra request',async()=>{
  const running=vi.fn(),request=vi.fn(async()=>({ok:true,headers:new Headers({'X-AquaSmart-Source':'local'}),json:async()=>({...baseline,running:true})}))
  vi.stubGlobal('fetch',request)
  render(<SimulationPanel refreshKey={0} onChange={()=>{}} onRunningChange={running} />)
  await waitFor(()=>expect(running).toHaveBeenLastCalledWith(true))
  expect(request).toHaveBeenCalledOnce()
})
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.unstubAllEnvs() })
it('selects, starts, pauses and resets using backend commands', async () => {
  let state = { ...baseline }
  const request = vi.fn().mockImplementation(async (_url: string, options: RequestInit) => {
    if (options.method === 'POST') {
      const command = JSON.parse(options.body as string)
      state = command.action === 'reset' ? { ...baseline } : { ...state, running: command.action === 'start', scenario: command.scenario, tick_count: 1 }
    }
    return { ok: true, headers: new Headers({ 'X-AquaSmart-Source': 'local' }), json: async () => state }
  })
  const refresh = vi.fn()
  vi.stubGlobal('fetch', request)
  render(<SimulationPanel refreshKey={0} onChange={refresh} />)
  await waitFor(() => expect(screen.getByRole('button', { name: 'Iniciar simulación' }).hasAttribute('disabled')).toBe(false))
  fireEvent.change(screen.getByRole('combobox', { name: 'Escenario IoT' }), { target: { value: 'leak' } })
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar simulación' }))
  await screen.findByText('En ejecución')
  expect(screen.getByLabelText('Estado de simulación').textContent).toContain('Simulación en ejecución. Escenario: Posible fuga')
  expect(screen.getByRole('region', { name: 'Control de simulación' }).getAttribute('data-running')).toBe('true')
  expect(request).toHaveBeenCalledWith('http://127.0.0.1:8000/monitoring/simulation', expect.objectContaining({
    method: 'POST', body: JSON.stringify({ action: 'start', scenario: 'leak' }), headers: { 'Content-Type': 'application/json' },
  }))
  fireEvent.click(screen.getByRole('button', { name: 'Pausar simulación' }))
  await screen.findByText('Pausada')
  expect(screen.getByLabelText('Estado de simulación').textContent).toContain('Simulación pausada')
  expect(screen.getByRole('region', { name: 'Control de simulación' }).getAttribute('data-running')).toBe('false')
  fireEvent.click(screen.getByRole('button', { name: 'Restablecer escenario' }))
  await waitFor(() => expect(refresh).toHaveBeenCalledTimes(3))
  expect((screen.getByRole('combobox', { name: 'Escenario IoT' }) as HTMLSelectElement).value).toBe('normal')
})

it('updates visible cycles without mutating the live announcement and announces applied scenario changes', async () => {
  let state = { ...baseline, running: true }
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, headers: new Headers({ 'X-AquaSmart-Source': 'local' }), json: async () => state })))
  const props = { refreshKey: 0, onChange: vi.fn() }
  const view = render(<SimulationPanel {...props} />)
  const region = screen.getByLabelText('Estado de simulación')
  await waitFor(() => expect(region.textContent).toContain('Simulación en ejecución'))
  const original = region.textContent
  const changes: MutationRecord[] = []
  const observer = new MutationObserver(records => changes.push(...records))
  observer.observe(region, { childList: true, characterData: true, subtree: true })
  state = { ...state, tick_count: 10 }
  view.rerender(<SimulationPanel {...props} refreshKey={1} />)
  await screen.findByText(/10 ciclos/)
  await new Promise(resolve => setTimeout(resolve, 0))
  expect(region.textContent).toBe(original)
  expect(changes).toHaveLength(0)
  expect(screen.getByText(/10 ciclos/).hasAttribute('aria-live')).toBe(false)
  observer.disconnect()
  state = { ...state, scenario: 'low_level' }
  view.rerender(<SimulationPanel {...props} refreshKey={2} />)
  await waitFor(() => expect(region.textContent).toContain('Nivel bajo'))
})

it('keeps request and simulator failures accessible while allowing recovery', async () => {
  const request = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ ok: true, headers: new Headers({ 'X-AquaSmart-Source': 'local' }), json: async () => ({ ...baseline, last_error: 'safe simulated failure' }) })
  vi.stubGlobal('fetch', request)
  const props = { refreshKey: 0, onChange: vi.fn() }
  const view = render(<SimulationPanel {...props} />)
  await screen.findByRole('alert')
  view.rerender(<SimulationPanel {...props} refreshKey={1} />)
  await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('El simulador se pausó'))
  expect(screen.getByLabelText('Estado de simulación').textContent).toContain('Simulación pausada')
})

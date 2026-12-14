import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { Dashboard } from './Dashboard'
import type { Overview } from '../api/monitoring'

afterEach(() => cleanup())

const measuredAt = '2026-12-10T18:00:25Z'
function overview(alerts: Overview['alerts']): Overview {
  return {
    data_source: 'synthetic',
    summary: { residential: { id: 'residential', name: 'Residencial de prueba' }, sectors: 1, tanks: 1,
      sensors: 1, sensors_with_readings: 0, open_incidents: 0, active_alerts: alerts.filter(a => a.closed_at === null).length, latest_measured_at: measuredAt },
    sectors: [{ id: 'sector', name: 'Sector de prueba' }],
    tanks: [{ id: 'tank', sector_id: 'sector', name: 'Tanque de prueba', capacity_m3: 50 }],
    sensors: [{ id: 'sensor', tank_id: 'tank', name: 'Nivel', measurement_kind: 'level', flow_role: null, status: 'enabled', unit: '%', latest_reading: null }],
    alerts, incidents: [],
  }
}

it('keeps the visible list semantic without announcing initial historical content', () => {
  const data = overview([{ id: 'alert', sensor_id: 'sensor', severity: 'critical', message: 'Alerta sintética de prueba', opened_at: measuredAt, closed_at: null }])
  render(<Dashboard data={data} refreshKey={0} />)
  expect(screen.getByRole('list').getAttribute('aria-live')).toBeNull()
  expect(screen.getByLabelText('Nuevas alertas').textContent).toBe('')
  expect(screen.getByText('Alerta sintética de prueba')).toBeTruthy()
})

it('keeps an empty polite announcer mounted without an empty visible list', () => {
  render(<Dashboard data={overview([])} refreshKey={0} />)
  expect(screen.getByText('No hay alertas activas.')).toBeTruthy()
  expect(screen.queryByRole('list')).toBeNull()
  expect(screen.getByLabelText('Nuevas alertas').getAttribute('aria-live')).toBe('polite')
  expect(screen.getByLabelText('Nuevas alertas').getAttribute('aria-atomic')).toBe('true')
})

const alert = (id: string, message = `Mensaje ${id}`): Overview['alerts'][number] => ({ id, message, sensor_id: 'sensor', severity: 'critical', opened_at: measuredAt, closed_at: null })

it('updates the existing announcer when the first alert appears', () => {
  const view = render(<Dashboard data={overview([])} refreshKey={0} />)
  const region = screen.getByLabelText('Nuevas alertas')
  view.rerender(<Dashboard data={overview([alert('first')])} refreshKey={1} />)
  expect(screen.getByLabelText('Nuevas alertas')).toBe(region)
  expect(region.textContent).toContain('Nueva alerta crítica en Tanque de prueba: Mensaje first')
})

it('announces only newly added alerts rather than repeating the visible list', () => {
  const view = render(<Dashboard data={overview([alert('first')])} refreshKey={0} />)
  view.rerender(<Dashboard data={overview([alert('first'), alert('second')])} refreshKey={1} />)
  expect(screen.getByLabelText('Nuevas alertas').textContent).toContain('Mensaje second')
  expect(screen.getByLabelText('Nuevas alertas').textContent).not.toContain('Mensaje first')
  expect(screen.getAllByRole('listitem')).toHaveLength(2)
})

it('does not mutate the announcer when polling returns the same alert identifiers', async () => {
  const view = render(<Dashboard data={overview([])} refreshKey={0} />)
  view.rerender(<Dashboard data={overview([alert('first')])} refreshKey={1} />)
  const region = screen.getByLabelText('Nuevas alertas')
  const changes: MutationRecord[] = []
  const observer = new MutationObserver(records => changes.push(...records))
  observer.observe(region, { childList: true, characterData: true, subtree: true })
  await act(async () => view.rerender(<Dashboard data={overview([alert('first')])} refreshKey={2} />))
  observer.disconnect()
  expect(changes).toHaveLength(0)
})

it.each(['removed', 'closed'] as const)('preserves the announcer and clears stale content when an alert is %s', outcome => {
  const view = render(<Dashboard data={overview([])} refreshKey={0} />)
  const region = screen.getByLabelText('Nuevas alertas')
  view.rerender(<Dashboard data={overview([alert('first')])} refreshKey={1} />)
  const remaining = outcome === 'closed' ? [{ ...alert('first'), closed_at: measuredAt }] : []
  view.rerender(<Dashboard data={overview(remaining)} refreshKey={2} />)
  expect(screen.getByLabelText('Nuevas alertas')).toBe(region)
  expect(region.textContent).toBe('')
  expect(view.container.querySelector('.alert-list')).toBeNull()
  expect(screen.getByText('No hay alertas activas.')).toBeTruthy()
})

it('inserts new announcement content even when distinct alerts have identical wording', () => {
  const view = render(<Dashboard data={overview([])} refreshKey={0} />)
  view.rerender(<Dashboard data={overview([alert('first', 'Mismo mensaje')])} refreshKey={1} />)
  const child = screen.getByLabelText('Nuevas alertas').firstChild
  view.rerender(<Dashboard data={overview([alert('first', 'Mismo mensaje'), alert('second', 'Mismo mensaje')])} refreshKey={2} />)
  expect(screen.getByLabelText('Nuevas alertas').firstChild).not.toBe(child)
})

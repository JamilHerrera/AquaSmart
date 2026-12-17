import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { PortalPage } from './PortalPage'

afterEach(cleanup)

it('explains the prototype limits and links to the existing local dashboard', () => {
  render(<PortalPage />)

  expect(screen.getByRole('heading', { level: 1, name: /gestionar el agua de tu residencial/i })).toBeTruthy()
  expect(screen.getByText('Demostración con datos sintéticos.')).toBeTruthy()
  expect(screen.getByText(/no se conecta a sensores físicos ni confirma fugas/i)).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Abrir demo' }).getAttribute('href')).toBe('/')
  expect(screen.getByRole('link', { name: 'Explorar la demo local' }).getAttribute('href')).toBe('/')
})

it('presents the proposed residential market, positioning, channels and actions as unvalidated', () => {
  render(<PortalPage />)

  expect(screen.getByRole('heading', { name: /coordinan el agua en comunidades residenciales/i })).toBeTruthy()
  expect(screen.getByText(/no un mercado validado/i)).toBeTruthy()
  expect(screen.getByRole('heading', { name: /antes de prometer resultados/i })).toBeTruthy()
  expect(screen.getByText(/no hay campañas, CRM ni analítica comercial integrados/i)).toBeTruthy()
  expect(screen.getByText(/sujetas a presupuesto y autorización/i)).toBeTruthy()
  expect(screen.getByText(/no hay resultados de campaña/i)).toBeTruthy()
  expect(screen.getByText(/esta página no recopila datos ni envía formularios/i)).toBeTruthy()
})

it('provides working section navigation and an accessible mobile menu control', () => {
  render(<PortalPage />)

  expect(screen.getByRole('link', { name: 'Mercado objetivo' }).getAttribute('href')).toBe('#mercado')
  expect(screen.getByRole('link', { name: 'Marketing' }).getAttribute('href')).toBe('#estrategia')
  const menu = screen.getByRole('button', { name: 'Abrir navegación' })
  expect(menu.getAttribute('aria-expanded')).toBe('false')
  fireEvent.click(menu)
  expect(screen.getByRole('button', { name: 'Cerrar navegación' }).getAttribute('aria-expanded')).toBe('true')
})

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { PortalPage } from './PortalPage'
import './theme.css'
import './portal.css'
import { initializeTheme } from './theme'

initializeTheme()

const root = document.getElementById('portal-root')
if (!root) throw new Error('No se encontró el elemento raíz del portal.')

createRoot(root).render(
  <StrictMode>
    <PortalPage />
  </StrictMode>,
)

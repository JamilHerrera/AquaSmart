import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ArFeasibility } from './ArFeasibility'
import '../theme.css'
import './ar.css'
import { initializeTheme } from '../theme'

initializeTheme()
createRoot(document.getElementById('root')!).render(<StrictMode><ArFeasibility /></StrictMode>)

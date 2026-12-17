import { useEffect, useRef, useState } from 'react'
import { controlSimulation, fetchSimulation, type Scenario, type SimulationState } from '../api/monitoring'
import { ModuleHeading } from './ModuleHeading'

export const scenarioNames: Record<Scenario, string> = {
  normal: 'Normal · baja demanda', low_level: 'Nivel bajo · tanque 1',
  leak: 'Posible fuga · tanque 2', offline: 'Sin comunicación · sensor de salida del tanque 3',
}

export function SimulationPanel({ refreshKey, onChange, onRunningChange }: { refreshKey: number; onChange: () => void;onRunningChange?:(running:boolean)=>void }) {
  const [state, setState] = useState<SimulationState | null>(null)
  const [scenario, setScenario] = useState<Scenario>('normal')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const command = useRef<AbortController | null>(null)
  useEffect(()=>{onRunningChange?.(state?.running===true && !error)},[state?.running,error,onRunningChange])
  useEffect(() => {
    const controller = new AbortController()
    let active = true
    const timeout = window.setTimeout(() => controller.abort(), 8000)
    fetchSimulation(controller.signal).then(result => { if (active) { setState(result); setError(false) } })
      .catch(() => { if (active) setError(true) })
      .finally(() => window.clearTimeout(timeout))
    return () => { active = false; controller.abort(); window.clearTimeout(timeout) }
  }, [refreshKey])
  useEffect(() => () => command.current?.abort(), [])

  async function send(action: 'start' | 'pause' | 'reset') {
    if (command.current) return
    const controller = new AbortController()
    command.current = controller
    const timeout = window.setTimeout(() => controller.abort(), 8000)
    setBusy(true)
    setError(false)
    try {
      const result = await controlSimulation(action, scenario, controller.signal)
      setState(result)
      if (action === 'reset') setScenario('normal')
      onChange()
    } catch {
      setError(true)
    } finally {
      window.clearTimeout(timeout)
      command.current = null
      setBusy(false)
    }
  }
  return <section id="simulation" className="panel simulation-panel module-section module-simulation" data-running={state?.running === true} aria-labelledby="simulation-title">
    <ModuleHeading id="simulation-title" icon="sensor" eyebrow="LABORATORIO IoT · SOLO EN MEMORIA" title="Control de simulación"
      description="Elige un escenario y observa sus efectos en el monitoreo.">
      <span className={`badge simulation-activity ${state?.running ? 'resolved' : 'neutral'}`}><span className="activity-dot" aria-hidden="true" />{state?.running ? 'En ejecución' : 'Pausada'}</span></ModuleHeading>
    <div className="simulation-body"><label>Escenario IoT<select value={scenario} onChange={event => setScenario(event.target.value as Scenario)} disabled={busy}>
      {Object.entries(scenarioNames).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></label><div className="simulation-actions">
      <button className="primary-button" disabled={busy || !state} onClick={() => send('start')}>{state?.running ? 'Aplicar escenario' : 'Iniciar simulación'}</button>
      <button disabled={busy || !state?.running} onClick={() => send('pause')}>Pausar simulación</button>
      <button disabled={busy || !state} onClick={() => send('reset')}>Restablecer escenario</button>
    </div>
    <p className="simulation-status">{state ? `${scenarioNames[state.scenario]} · ${state.tick_count} ciclos · actualización cada ${state.interval_seconds} s` : 'Preparando simulador…'}</p>
    <p className="sr-only" role="status" aria-live="polite" aria-atomic="true" aria-label="Estado de simulación">{state ? `${state.running ? 'Simulación en ejecución' : 'Simulación pausada'}. Escenario: ${scenarioNames[state.scenario]}.` : ''}</p>
    {error && <p role="alert" className="control-error">No se pudo consultar o controlar la simulación. Se reintentará con la actualización.</p>}
    {state?.last_error && <p role="alert" className="control-error">El simulador se pausó por un fallo. Restablece el escenario para continuar.</p>}
    <p className="simulation-explanation">Mediciones y alertas IoT temporales. Restablecer conserva reportes y fotografías; su tipo de almacenamiento se indica en Reportes de la comunidad.</p>
    {state && <details className="rule-details"><summary>Reglas de detección configuradas · sin IA entrenada</summary>
      <p>Aplicar un escenario fija condiciones iniciales demostrativas; no representa cambios físicos instantáneos. Al iniciar se archivan las alertas precargadas en memoria.</p><ul>
      <li>Nivel crítico menor a {state.rules.low_level_percent}% · recuperación desde {state.rules.recovery_level_percent}%.</li>
      <li>Salida mayor a {state.rules.outlet_threshold_lpm} L/min en el escenario de baja demanda.</li>
      <li>Salida − entrada mayor a {state.rules.imbalance_threshold_lpm} L/min durante {state.rules.imbalance_ticks} ciclos.</li>
      <li>Sin comunicación durante al menos {state.rules.offline_seconds} s. Una posible fuga requiere verificación humana.</li>
    </ul></details>}
    </div>
  </section>
}

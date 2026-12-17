import { useEffect, useState } from 'react'
import { fetchOverview, type Overview } from './api/monitoring'
import { Dashboard } from './components/Dashboard'
import { Icon, type IconName } from './components/Icon'
import { SimulationPanel } from './components/SimulationPanel'
import { MapPanel } from './components/MapPanel'
import { IncidentPanel, type ReportContext } from './components/IncidentPanel'
import { useTheme } from './useTheme'
import { ThemeToggle } from './components/ThemeToggle'

const navigation: { id: string; label: string; icon: IconName }[] = [
  { id: 'overview', label: 'Visión general', icon: 'overview' },
  { id: 'tanks', label: 'Tanques', icon: 'tank' },
  { id: 'simulation', label: 'Simulación IoT', icon: 'sensor' },
  { id: 'map', label: 'Mapa interactivo', icon: 'map' },
  { id: 'sensors', label: 'Sensores', icon: 'sensor' },
  { id: 'alerts', label: 'Alertas', icon: 'alert' },
  { id: 'incidents', label: 'Incidentes', icon: 'incident' },
  { id: 'reports', label: 'Crear reporte', icon: 'incident' },
]

export default function App() {
  const { theme, selectTheme } = useTheme()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [data, setData] = useState<Overview | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const [active, setActive] = useState('overview')
  const [reportContext, setReportContext] = useState<ReportContext>({})
  const [selectedIncident, setSelectedIncident] = useState('')
  const [simulationRunning,setSimulationRunning]=useState(false)
  function openReports() { window.location.hash = 'reports'; setActive('reports') }
  useEffect(() => {
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 8000)
    let polling: number | undefined
    let current = true
    setLoading(true)
    setError(false)
    fetchOverview(controller.signal).then(result => { if (current) setData(result) })
      .catch(() => { if (current) setError(true) })
      .finally(() => {
        window.clearTimeout(timeout)
        if (current) {
          setLoading(false)
          polling = window.setTimeout(() => setAttempt(value => value + 1), 2000)
        }
      })
    return () => { current = false; controller.abort(); window.clearTimeout(timeout); window.clearTimeout(polling) }
  }, [attempt])
  useEffect(() => {
    if (!menuOpen) return
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenuOpen(false) }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [menuOpen])
  return <div className={`app-layout ${sidebarCollapsed ? 'is-collapsed' : ''}`}>
    <a className="skip-link" href="#main">Saltar al contenido</a>
    {menuOpen && <button className="nav-overlay" aria-label="Cerrar navegación" onClick={() => setMenuOpen(false)} />}
    <aside id="navigation" className={`sidebar ${menuOpen ? 'is-open' : ''}`}>
      <a href="#overview" className="brand" onClick={() => setMenuOpen(false)}><span className="brand-mark"><Icon name="drop" /></span>
        <span className="brand-copy">Aqua<span className="brand-light">Smart</span><small>GESTIÓN DEL AGUA</small></span></a>
      <p className="nav-caption">ESPACIO DE TRABAJO</p>
      <nav aria-label="Navegación principal">{navigation.map(item => <a key={item.id} href={`#${item.id}`}
        className={active === item.id ? 'active' : ''} aria-current={active === item.id ? 'location' : undefined}
        title={item.label} onClick={() => { setActive(item.id); setMenuOpen(false); if (item.id === 'reports') setReportContext({}) }}><Icon name={item.icon} /><span className="nav-label">{item.label}</span>
        {active === item.id && <span className="nav-active-dot" />}</a>)}</nav>
      <a className="about-project-card" href="/portal.html" title="Acerca de AquaSmart" onClick={() => setMenuOpen(false)}>
        <span className="about-project-icon"><Icon name="info" /></span>
        <span className="about-project-copy"><strong>Acerca de AquaSmart</strong><small>Conoce el proyecto</small></span></a>
      <div className="sidebar-bottom"><span className="local-dot" /> ENTORNO LOCAL
        <p>Un proyecto para cuidar<br />cada gota.</p><small>CEUTEC · Honduras<br />Prototipo académico</small></div>
    </aside>
    <div className="workspace">
      <header className="topbar"><div className="topbar-left"><button className="menu-toggle" aria-label="Abrir navegación"
        aria-controls="navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}><Icon name="menu" /></button>
        <button className="desktop-menu-toggle" type="button" aria-label={sidebarCollapsed ? 'Expandir menú lateral' : 'Contraer menú lateral'}
          aria-controls="navigation" aria-expanded={!sidebarCollapsed} onClick={() => setSidebarCollapsed(value => !value)}>
          <Icon name={sidebarCollapsed ? 'chevronRight' : 'chevronLeft'} /></button>
        <span className="residential-mark"><Icon name="tank" /></span><span className="residential-copy">{data?.summary.residential.name ?? 'Espacio demostrativo'}<small>San Pedro Sula, Honduras · Ubicación ficticia</small></span></div>
        <div className="topbar-actions"><span className="demo-pill"><span /> Modo demostrativo</span><ThemeToggle theme={theme} onChange={selectTheme} /></div></header>
      <main id="main">
        <section id="overview" className="page-heading"><div><p className="eyebrow">MONITOREO HÍDRICO RESIDENCIAL</p>
          <h1>Visión general<span>.</span></h1><p>Una mirada clara al agua de tu comunidad.</p></div>
          <button className="refresh-button" disabled={loading} onClick={() => setAttempt(value => value + 1)}>
            <Icon name="refresh" />{loading ? 'Actualizando…' : 'Actualizar'}</button></section>
        <div className="demo-notice"><Icon name="drop" /><p><strong>Simulación IoT local.</strong> Historial demostrativo y nuevas mediciones sintéticas en memoria.
          Sin sensores físicos ni integración oficial con Aguas de San Pedro.</p><span>DATOS SINTÉTICOS</span></div>
        {error && <div role="alert" className="error-banner">No se pudieron cargar los datos. Comprueba que el servidor local esté iniciado y pulsa Actualizar.
          {data && ' Se conservan los últimos datos cargados.'}</div>}
        {loading && !data && <div role="status" className="loading-state"><div className="skeleton-row">{[0, 1, 2, 3].map(index => <div key={index} />)}</div>
          <p>Cargando datos de AquaSmart…</p></div>}
        {data && <><SimulationPanel refreshKey={attempt} onChange={() => setAttempt(value => value + 1)} onRunningChange={setSimulationRunning} />
          <div className="demo-shortcuts"><a href="#simulation">1. Simular escenario</a><a href="#map">2. Localizar problema</a><a href="#reports" onClick={() => setReportContext({})}>3. Crear reporte</a></div>
          <Dashboard data={data} refreshKey={attempt} running={simulationRunning} onIncidentSelect={id => { setSelectedIncident(id); openReports() }} onReportAlert={alert => {
            const sensor = data.sensors.find(item => item.id === alert.sensor_id)
            const tank = data.tanks.find(item => item.id === sensor?.tank_id)
            if (tank) { setReportContext({ alert_id: alert.id, tank_id: tank.id, sector_id: tank.sector_id, latitude: tank.latitude, longitude: tank.longitude }); openReports() }
          }} /><MapPanel refreshKey={attempt} onReportLocation={point => { setReportContext({ latitude: point.latitude, longitude: point.longitude }); openReports() }} />
          <IncidentPanel data={data} context={reportContext} selectedId={selectedIncident} refreshKey={attempt} onSelect={setSelectedIncident} onChange={() => setAttempt(value => value + 1)} /></>}
        <footer className="page-footer"><span>AquaSmart · Tecnología para un recurso esencial.</span><a className="about-project-link" href="/portal.html">Acerca de AquaSmart</a><span>
          {data?.summary.latest_measured_at ? `Última lectura: ${new Intl.DateTimeFormat('es-HN', { dateStyle: 'medium', timeStyle: 'medium', timeZone: 'America/Tegucigalpa' }).format(new Date(data.summary.latest_measured_at))} · Honduras` : 'Sin fecha de lectura disponible'}
        </span></footer>
      </main>
    </div>
  </div>
}

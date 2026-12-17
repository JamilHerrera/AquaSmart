import { useState } from 'react'
import { Icon } from './components/Icon'
import { ThemeToggle } from './components/ThemeToggle'
import { useTheme } from './useTheme'

const navigation = [
  { href: '#solucion', label: 'La propuesta' },
  { href: '#beneficios', label: 'Beneficios' },
  { href: '#mercado', label: 'Mercado objetivo' },
  { href: '#estrategia', label: 'Marketing' },
]

const channels = [
  {
    name: 'Contenido y búsqueda orgánica',
    role: 'Responder búsquedas informativas con guías breves sobre niveles, mantenimiento y posibles anomalías.',
    status: 'Acción propuesta',
  },
  {
    name: 'LinkedIn',
    role: 'Compartir el enfoque técnico donde se relacionan administradores y profesionales inmobiliarios.',
    status: 'Acción propuesta',
  },
  {
    name: 'Facebook e Instagram',
    role: 'Mostrar infografías y videos educativos del prototipo, identificando siempre los datos como ilustrativos.',
    status: 'Acción propuesta',
  },
  {
    name: 'WhatsApp Business y correo',
    role: 'Dar seguimiento a consultas y coordinar demostraciones, con consentimiento y un contacto oficial.',
    status: 'Canal por definir',
  },
]

export function PortalPage() {
  const { theme, selectTheme } = useTheme()
  const [menuOpen, setMenuOpen] = useState(false)

  return <div className="portal-page">
    <a className="portal-skip-link" href="#contenido">Saltar al contenido</a>
    <header className="portal-header">
      <div className="portal-header-inner">
        <a className="portal-brand" href="/portal.html" aria-label="AquaSmart, inicio del portal">
          <span className="portal-brand-mark"><Icon name="drop" /></span>
          <span>Aqua<span>Smart</span><small>GESTIÓN HÍDRICA RESIDENCIAL</small></span>
        </a>
        <button className="portal-menu-toggle" type="button" aria-label={menuOpen ? 'Cerrar navegación' : 'Abrir navegación'}
          aria-controls="portal-navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(value => !value)}>
          <Icon name="menu" />
        </button>
        <nav id="portal-navigation" className={`portal-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Navegación del portal">
          {navigation.map(item => <a key={item.href} href={item.href} onClick={() => setMenuOpen(false)}>{item.label}</a>)}
        </nav>
        <div className="portal-header-actions">
          <ThemeToggle theme={theme} onChange={selectTheme} />
          <a className="portal-button portal-button-small" href="/">Abrir demo</a>
        </div>
      </div>
    </header>

    <main id="contenido" className="portal-main">
      <section className="portal-hero" aria-labelledby="portal-title">
        <div className="portal-hero-copy">
          <p className="portal-eyebrow"><span /> PROTOTIPO ACADÉMICO · CEUTEC HONDURAS</p>
          <h1 id="portal-title">Más claridad para gestionar el agua de tu residencial.</h1>
          <p className="portal-lead">AquaSmart explora cómo reunir la visualización de tanques, señales de anomalía y seguimiento de incidencias en una sola experiencia.</p>
          <div className="portal-hero-actions">
            <a className="portal-button" href="/">Explorar la demo local <span aria-hidden="true">→</span></a>
            <a className="portal-text-link" href="#solucion">Conocer la propuesta</a>
          </div>
          <p className="portal-demo-disclaimer"><Icon name="alert" /><span><strong>Demostración con datos sintéticos.</strong> No se conecta a sensores físicos ni confirma fugas.</span></p>
        </div>

        <figure className="portal-preview">
          <div className="portal-preview-top">
            <span className="portal-preview-icon"><Icon name="tank" /></span>
            <div><strong>Panel residencial</strong><small>Vista conceptual · entorno local</small></div>
            <span className="portal-synthetic-tag">SIMULADO</span>
          </div>
          <div className="portal-preview-body">
            <div className="portal-tank-illustration" aria-hidden="true">
              <span className="portal-tank-glow" />
              <span className="portal-tank-cap" />
              <span className="portal-tank-water" />
              <span className="portal-tank-base" />
            </div>
            <div className="portal-preview-copy">
              <p className="portal-preview-label">INFORMACIÓN QUE REÚNE LA DEMO</p>
              <ul>
                <li><Icon name="tank" /><span>Estado de tanques</span></li>
                <li><Icon name="sensor" /><span>Lecturas de ejemplo</span></li>
                <li><Icon name="alert" /><span>Señales para revisión humana</span></li>
              </ul>
            </div>
          </div>
          <figcaption>Ilustración representativa; no muestra mediciones reales.</figcaption>
        </figure>
      </section>

      <div className="portal-trust-strip">
        <span><Icon name="overview" /> Prototipo local</span>
        <span><Icon name="sensor" /> Reglas explicables</span>
        <span><Icon name="incident" /> Seguimiento de reportes</span>
        <span className="portal-trust-note">Sin sensores reales ni servicio remoto</span>
      </div>

      <section id="solucion" className="portal-section portal-problem-section" aria-labelledby="problem-title">
        <div className="portal-section-intro">
          <p className="portal-eyebrow">EL RETO Y LA PROPUESTA</p>
          <h2 id="problem-title">Pasar de reportes dispersos a una visión más ordenada.</h2>
        </div>
        <div className="portal-problem-grid">
          <article className="portal-info-card portal-problem-card">
            <span className="portal-card-kicker">EL PROBLEMA QUE EXPLORAMOS</span>
            <h3>La información suele llegar cuando alguien ya notó una falla.</h3>
            <p>En una residencial, las revisiones manuales y los avisos dispersos pueden dificultar ver el estado de los tanques, priorizar una inspección y conservar el historial de atención.</p>
          </article>
          <article className="portal-info-card portal-solution-card">
            <span className="portal-card-kicker">LA RESPUESTA DEL PROTOTIPO</span>
            <h3>Una demostración para observar, interpretar y dar seguimiento.</h3>
            <p>El dashboard reúne lecturas simuladas, reglas configurables y reportes locales. Las alertas son indicios para que una persona revise la situación, no diagnósticos automáticos.</p>
          </article>
        </div>
        <div className="portal-flow" aria-label="Flujo de la demostración">
          <article><span>01</span><Icon name="overview" /><h3>Observar</h3><p>Consultar tanques e historial en el dashboard de demostración.</p></article>
          <span className="portal-flow-arrow" aria-hidden="true">→</span>
          <article><span>02</span><Icon name="alert" /><h3>Revisar señales</h3><p>Las reglas muestran condiciones que podrían requerir inspección humana.</p></article>
          <span className="portal-flow-arrow" aria-hidden="true">→</span>
          <article><span>03</span><Icon name="incident" /><h3>Dar seguimiento</h3><p>Registrar un reporte ilustrativo y consultar sus cambios de estado.</p></article>
        </div>
      </section>

      <section id="beneficios" className="portal-section portal-benefits-section" aria-labelledby="benefits-title">
        <div className="portal-section-intro">
          <p className="portal-eyebrow">VALOR DE LA PROPUESTA</p>
          <h2 id="benefits-title">Una experiencia pensada para hacer visible el proceso.</h2>
          <p>Beneficios que presenta el prototipo; su impacto en una instalación real todavía no se ha medido.</p>
        </div>
        <div className="portal-benefit-grid">
          <article className="portal-benefit-card"><span><Icon name="overview" /></span><h3>Información reunida</h3><p>Una vista demostrativa conecta tanques, sensores simulados, alertas e incidencias.</p></article>
          <article className="portal-benefit-card"><span><Icon name="alert" /></span><h3>Reglas comprensibles</h3><p>Las señales se originan en umbrales explícitos y pueden revisarse por el equipo.</p></article>
          <article className="portal-benefit-card"><span><Icon name="incident" /></span><h3>Atención documentada</h3><p>Los reportes locales permiten mostrar evidencia y seguir estados de atención.</p></article>
          <article className="portal-benefit-card"><span><Icon name="tank" /></span><h3>Vista visual del tanque</h3><p>El modelo 3D ayuda a explorar la propuesta; es ilustrativo, no un plano técnico.</p></article>
        </div>
      </section>

      <section id="mercado" className="portal-section portal-market-section" aria-labelledby="market-title">
        <div className="portal-market-copy">
          <p className="portal-eyebrow">MERCADO OBJETIVO PROPUESTO</p>
          <h2 id="market-title">Para quienes coordinan el agua en comunidades residenciales.</h2>
          <p>El avance académico enfoca la propuesta B2B en residenciales privadas y condominios urbanos de San Pedro Sula y el Valle de Sula. El rango inicial de 50–500 viviendas y este segmento son hipótesis de trabajo, no un mercado validado.</p>
          <div className="portal-market-tags"><span>Administradores residenciales</span><span>Juntas de condominios</span><span>Gestores inmobiliarios</span><span>50–500 viviendas · rango propuesto</span></div>
        </div>
        <div className="portal-needs-card">
          <h3>Necesidades a validar con potenciales usuarios</h3>
          <ul>
            <li><span>01</span> Mejor visibilidad del estado de cisternas y tanques.</li>
            <li><span>02</span> Menos fragmentación al registrar avisos e incidencias.</li>
            <li><span>03</span> Historial claro para priorizar inspecciones y conversar sobre mantenimiento.</li>
          </ul>
          <p>La validación requiere entrevistas con administradores y juntas; no se han medido ahorros ni retorno de inversión.</p>
        </div>
      </section>

      <section id="estrategia" className="portal-section portal-marketing-section" aria-labelledby="marketing-title">
        <div className="portal-section-intro">
          <p className="portal-eyebrow">ESTRATEGIA DE COMUNICACIÓN</p>
          <h2 id="marketing-title">Explicar con claridad antes de prometer resultados.</h2>
          <p>Canales y acciones planteados para el proyecto académico. No hay campañas, CRM ni analítica comercial integrados.</p>
        </div>
        <div className="portal-positioning">
          <span>POSICIONAMIENTO</span>
          <p>AquaSmart es un prototipo local que reúne una vista demostrativa de tanques, alertas basadas en reglas y seguimiento de reportes para explorar una gestión residencial más ordenada.</p>
        </div>
        <div className="portal-marketing-grid">
          <article className="portal-message-card">
            <h3>Mensajes clave</h3>
            <ul>
              <li>Visibilidad centralizada en una demostración.</li>
              <li>Alertas orientativas para apoyar la revisión humana.</li>
              <li>Incidencias con contexto e historial local.</li>
            </ul>
          </article>
          <article className="portal-channel-card">
            <h3>Canales propuestos</h3>
            <div className="portal-channel-list">{channels.map(channel => <div key={channel.name}>
              <div><strong>{channel.name}</strong><span>{channel.status}</span></div><p>{channel.role}</p>
            </div>)}</div>
            <p className="portal-paid-note">Publicidad pagada y herramientas comerciales quedan como opciones futuras, sujetas a presupuesto y autorización; no forman parte de esta demo.</p>
          </article>
        </div>
        <div className="portal-funnel">
          <div><span>ATRAER</span><p>Contenido educativo y búsqueda orgánica.</p></div>
          <span aria-hidden="true">→</span>
          <div><span>EXPLICAR</span><p>Landing clara y demostración local.</p></div>
          <span aria-hidden="true">→</span>
          <div><span>APRENDER</span><p>Entrevistas y consultas voluntarias, antes de evaluar un piloto.</p></div>
        </div>
        <p className="portal-kpi-note">Si se valida la estrategia, se podrían medir visitas, consultas válidas y demostraciones. Las metas de CTR y costo por prospecto del avance académico son hipótesis; no hay resultados de campaña.</p>
        <p className="portal-consent-note">El contacto por correo o WhatsApp es una acción propuesta. Esta página no recopila datos ni envía formularios.</p>
      </section>

      <section className="portal-cta-section" aria-labelledby="cta-title">
        <div><p className="portal-eyebrow">CONOCE LA DEMOSTRACIÓN</p><h2 id="cta-title">Explora el prototipo con datos de ejemplo.</h2>
          <p>La demo local permite recorrer el dashboard y ver cómo se relacionan las lecturas simuladas con los reportes.</p></div>
        <a className="portal-button portal-button-light" href="/">Abrir dashboard local <span aria-hidden="true">→</span></a>
      </section>
    </main>

    <footer className="portal-footer">
      <a className="portal-brand" href="/portal.html"><span className="portal-brand-mark"><Icon name="drop" /></span>
        <span>Aqua<span>Smart</span><small>CEUTEC · HONDURAS</small></span></a>
      <p>Prototipo académico. Datos sintéticos; no representa monitoreo de una instalación real.</p>
      <a href="/">Ir a la demo local</a>
    </footer>
  </div>
}

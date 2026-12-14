import { useEffect, useRef, useState, type FormEvent } from 'react'
import { advanceIncident, createReport, fetchIncident, incidentPhotoUrl, type IncidentDetail, type Overview, type ReportInput } from '../api/monitoring'
import { LeafletMap } from './LeafletMap'
import { measurementTime } from './HistoryChart'
import { ModuleHeading } from './ModuleHeading'

export interface ReportContext { sector_id?: string; tank_id?: string; alert_id?: string; latitude?: number; longitude?: number }
const categories = { possible_leak: 'Posible fuga', no_water: 'Falta de agua', infrastructure_damage: 'Daño de infraestructura', overflow: 'Desbordamiento', other: 'Otro' }
const states = { open: 'Abierto', in_progress: 'En progreso', resolved: 'Resuelto' }
type DetailState = { id: string; detail: IncidentDetail | null; phase: 'idle' | 'loading' | 'success' | 'error'; error: string }

export function IncidentPanel({ data, context, selectedId, refreshKey, onSelect, onChange }: {
  data: Overview; context: ReportContext; selectedId: string; refreshKey: number; onSelect: (id: string) => void; onChange: () => void
}) {
  const [detailState, setDetailState] = useState<DetailState>({ id: '', detail: null, phase: 'idle', error: '' })
  const detail = detailState.id === selectedId ? detailState.detail : null
  const error = detailState.id === selectedId ? detailState.error : ''
  const selection = useRef(selectedId)
  selection.current = selectedId
  const readRevision = useRef(0)
  const pendingRead = useRef<{ controller: AbortController; timeout: number } | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => () => {
    ++readRevision.current
    pendingRead.current?.controller.abort()
    if (pendingRead.current) window.clearTimeout(pendingRead.current.timeout)
    pendingRead.current = null
  }, [selectedId])
  useEffect(() => {
    if (!selectedId) { setDetailState({ id: '', detail: null, phase: 'idle', error: '' }); return }
    // Polling must not cancel a slow read every two seconds and starve recovery.
    if (pendingRead.current) return
    const controller = new AbortController()
    const revision = ++readRevision.current
    const timeout = window.setTimeout(() => controller.abort(), 8000)
    pendingRead.current = { controller, timeout }
    const current = () => revision === readRevision.current && selection.current === selectedId
    setDetailState(previous => ({ id: selectedId, detail: previous.id === selectedId ? previous.detail : null, phase: 'loading', error: '' }))
    fetchIncident(selectedId, controller.signal).then(result => {
      if (result.id !== selectedId) throw new Error('Unexpected incident')
      if (current()) setDetailState({ id: selectedId, detail: result, phase: 'success', error: '' })
    }).catch(() => {
      if (current()) setDetailState(previous => ({ ...previous, phase: 'error', error: 'No se pudo cargar el detalle.' }))
    }).finally(() => {
      window.clearTimeout(timeout)
      if (pendingRead.current?.controller === controller) pendingRead.current = null
    })
  }, [selectedId, refreshKey])
  async function advance() {
    if (!detail || busy) return
    const id = detail.id
    ++readRevision.current // An older read must not overwrite the result of a write.
    pendingRead.current?.controller.abort()
    if (pendingRead.current) window.clearTimeout(pendingRead.current.timeout)
    pendingRead.current = null
    setBusy(true)
    setDetailState(current => ({ ...current, error: '' }))
    try {
      const updated = await advanceIncident(detail, AbortSignal.timeout(8000))
      if (selection.current === id) {
        ++readRevision.current
        setDetailState({ id, detail: updated, phase: 'success', error: '' })
      }
      onChange()
    } catch {
      if (selection.current === id) setDetailState(current => ({ ...current, phase: 'error', error: 'No se confirmó el cambio. Actualiza el detalle antes de reintentar.' }))
    }
    finally { setBusy(false) }
  }
  return <section id="reports" className="panel report-panel module-section module-incidents" aria-labelledby="reports-title">
    <ModuleHeading id="reports-title" icon="incident" eyebrow="REPORTAR · REVISAR · RESOLVER" title="Reportes de la comunidad"
      description="Registra una observación y consulta su avance local."><span className="demo-pill">{data.incident_storage === 'sqlite' ? 'Guardado local' : 'Sesión anterior'}</span></ModuleHeading>
    <p className="panel-note">Usa únicamente información y fotografías ficticias. {data.incident_storage === 'sqlite'
      ? 'Reportes, fotos e historial confirmados se guardan en SQLite y se recuperan al reiniciar. Las mediciones y alertas IoT son temporales.'
      : 'Este backend anterior no confirma persistencia. Sus reportes siguen en memoria; no cierres la sesión esperando recuperarlos.'} Restablecer conserva los reportes.</p>
    <div className="report-grid"><ReportForm key={JSON.stringify(context)} data={data} context={context} onCreated={id => { onSelect(id); onChange() }} />
      <div className="incident-detail" aria-busy={!!selectedId && (detailState.id !== selectedId || detailState.phase === 'loading' || busy)}><h3>Seguimiento del incidente</h3>
        <label>Selecciona un incidente<select value={selectedId} onChange={event => onSelect(event.target.value)}><option value="">Seleccionar…</option>
          {data.incidents.map(item => <option key={item.id} value={item.id}>{item.title || item.description.slice(0, 65)}</option>)}</select></label>
        {error && <p role="alert" className="control-error">{error}{detail ? ' Se conserva el último detalle disponible.' : ''}</p>}
        {detail && detail.id === selectedId ? <><span className={`badge ${detail.status === 'resolved' ? 'resolved' : 'neutral'}`}>{states[detail.status]}</span>
          <h3>{detail.title || 'Incidente demostrativo'}</h3><p className="report-description">{detail.description}</p>
          <p>{detail.category ? categories[detail.category as keyof typeof categories] : 'Registro histórico'} · {data.sectors.find(s => s.id === detail.sector_id)?.name}</p>
          {detail.alert_context && <p className="demo-notice">Alerta vinculada: {detail.alert_context}. Requiere verificación humana.</p>}
          {detail.has_photo && <img className="report-photo" src={incidentPhotoUrl(detail.id)} alt="Evidencia sintética del incidente" onError={event => { event.currentTarget.alt = 'Fotografía no disponible; actualiza el detalle.' }} />}
          <p className="muted">{detail.source === 'local_report' ? 'Reporte local' : 'Incidente histórico sintético'} · {detail.latitude.toFixed(6)}, {detail.longitude.toFixed(6)}</p>
          <ol className="status-history">{detail.history.map((event, index) => <li key={index}><strong>{states[event.status]}</strong><small>{measurementTime(event.created_at)}</small></li>)}</ol>
          {detail.status !== 'resolved' && <button className="refresh-button" disabled={busy} onClick={advance}>{busy ? 'Guardando…' : detail.status === 'open' ? 'Marcar en progreso' : 'Marcar resuelto'}</button>}
        </> : <p className="empty">{!selectedId ? 'Selecciona un incidente para ver la evidencia y su historial.' : error ? 'Detalle no disponible. Usa Actualizar para reintentar.' : 'Cargando detalle…'}</p>}
      </div></div>
  </section>
}

function ReportForm({ data, context, onCreated }: { data: Overview; context: ReportContext; onCreated: (id: string) => void }) {
  const pendingSubmission = useRef<{ input: ReportInput; key: string } | null>(null)
  const [sector, setSector] = useState(context.sector_id || data.sectors[0]?.id || '')
  const [tank, setTank] = useState(context.tank_id || '')
  const [location, setLocation] = useState<[number, number] | null>(context.latitude !== undefined && context.longitude !== undefined ? [context.latitude, context.longitude] : null)
  const [photo, setPhoto] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [busy, setBusy] = useState(false)
  const [reading, setReading] = useState(false)
  async function choosePhoto(file?: File) {
    setPhoto(''); setError('')
    if (!file) return
    if (file.size > 2 * 1024 * 1024 || !['image/jpeg', 'image/png'].includes(file.type)) { setError('Selecciona una imagen JPEG o PNG de hasta 2 MiB.'); return }
    setReading(true)
    try {
      const result = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(file) })
      setPhoto(result)
    } catch { setError('No se pudo leer la imagen.') }
    finally { setReading(false) }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setSuccess(false)
    if (!location) { setError('Selecciona una ubicación en el mapa.'); return }
    const form = event.currentTarget
    const fields = new FormData(form)
    const input: ReportInput = { title: String(fields.get('title')).trim(), description: String(fields.get('description')).trim(), category: String(fields.get('category')),
      sector_id: sector, tank_id: tank || null, latitude: location[0], longitude: location[1], ...(context.alert_id ? { alert_id: context.alert_id } : {}), ...(photo ? { photo_base64: photo.split(',')[1] } : {}) }
    setBusy(true)
    try {
      if (!pendingSubmission.current || JSON.stringify(pendingSubmission.current.input) !== JSON.stringify(input)) {
        pendingSubmission.current = { input, key: crypto.randomUUID() }
      }
      const created = await createReport(input, AbortSignal.timeout(15000), pendingSubmission.current.key)
      pendingSubmission.current = null
      onCreated(created.id); form.reset(); setPhoto(''); setSuccess(true)
    }
    catch { setError('No se confirmó el reporte. Revisa campos, ubicación cercana a la residencial, imagen (máximo 4096 px por lado y 8 MP), límite de 20 reportes y almacenamiento local. Conserva el borrador y actualiza antes de reintentar.') }
    finally { setBusy(false) }
  }
  return <form className="report-form" onSubmit={submit}><h3>Crear reporte demostrativo</h3>
    {context.alert_id && <p className="demo-notice">Reporte vinculado a una alerta; tanque y sector conservados.</p>}
    <label>Título<input name="title" required minLength={5} maxLength={100} placeholder="Ej. Revisar salida del tanque" /></label>
    <label>Descripción<textarea name="description" required minLength={10} maxLength={1000} rows={3} placeholder="Describe lo observado sin incluir datos personales." /></label>
    <label>Categoría<select name="category">{Object.entries(categories).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
    <div className="form-row"><label>Sector<select value={sector} disabled={!!context.alert_id} onChange={event => { setSector(event.target.value); setTank('') }}>{data.sectors.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label>Tanque (opcional)<select value={tank} disabled={!!context.alert_id} onChange={event => setTank(event.target.value)}><option value="">Sin tanque específico</option>{data.tanks.filter(item => item.sector_id === sector).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label></div>
    <fieldset className="location-picker"><legend>Ubicación demostrativa *</legend><p>Haz clic en el mapa; no se solicita GPS. También puedes seleccionar un tanque.</p>
      <LeafletMap points={location ? [{ id: 'draft', kind: 'incident', label: 'Ubicación del reporte', latitude: location[0], longitude: location[1], status: 'warning', description: 'Borrador local' }] : []} selectedKey="" onSelect={() => {}} onPick={(lat, lng) => setLocation([lat, lng])} />
      <label>Ubicar en un tanque<select value="" onChange={event => { const selected = data.tanks.find(item => item.id === event.target.value) as (typeof data.tanks[number] & { latitude?: number; longitude?: number }) | undefined; if (selected?.latitude !== undefined && selected.longitude !== undefined) setLocation([selected.latitude, selected.longitude]) }}><option value="">Seleccionar ubicación…</option>{data.tanks.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <output>{location ? `${location[0].toFixed(6)}, ${location[1].toFixed(6)}` : 'Ubicación pendiente'}</output></fieldset>
    <div className="photo-controls"><label className={`photo-choice ${busy || reading ? 'is-disabled' : ''}`}>Fotografía opcional · JPEG/PNG ≤ 2 MiB
      <span className="photo-choice-button">Seleccionar imagen</span><input className="photo-file-input" type="file" disabled={busy || reading} accept="image/jpeg,image/png" onChange={event => { void choosePhoto(event.target.files?.[0]); event.target.value = '' }} /></label>
    <label className={`photo-choice ${busy || reading ? 'is-disabled' : ''}`}>Tomar foto (móvil)
      <span className="photo-choice-button">Usar cámara</span><input className="photo-file-input" type="file" disabled={busy || reading} accept="image/jpeg,image/png" capture="environment" onChange={event => { void choosePhoto(event.target.files?.[0]); event.target.value = '' }} /></label></div>
    <p className="photo-help">{reading ? 'Leyendo imagen…' : photo ? 'Imagen seleccionada. Puedes reemplazarla o quitarla.' : 'Sin fotografía seleccionada. La cámara depende del dispositivo.'}</p>
    {photo && <div><img className="report-photo" src={photo} alt="Vista previa de la fotografía seleccionada" /><button type="button" onClick={() => setPhoto('')}>Quitar fotografía</button></div>}
    {error && <p role="alert" className="control-error">{error}</p>}{success && <p role="status">Reporte creado. Puedes consultar su seguimiento.</p>}
    <button className="refresh-button" disabled={busy || reading} type="submit">{busy ? 'Enviando…' : reading ? 'Leyendo imagen…' : 'Crear reporte'}</button>
  </form>
}

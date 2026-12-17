export interface Reading { id: string; sensor_id: string; value: number; measured_at: string; received_at: string; source: 'simulated'; origin?: 'historical' | 'simulation' }
export interface Tank { id: string; sector_id: string; name: string; capacity_m3: number; latitude?: number; longitude?: number }
export interface Sensor {
  id: string; tank_id: string; name: string; measurement_kind: 'level' | 'flow';
  flow_role: 'inlet' | 'outlet' | null; status: 'enabled' | 'disabled'; unit: '%' | 'L/min'; latest_reading: Reading | null
  telemetry_status?: 'historical' | 'online' | 'offline' | 'pending'
}
export interface Alert { id: string; sensor_id: string; severity: 'critical' | 'warning'; message: string; closed_at: string | null; opened_at: string; origin?: 'historical' | 'simulation'; rule_code?: 'low_level' | 'possible_leak' | 'sensor_offline' | 'flow_imbalance' }
export interface Incident { id: string; sector_id: string; tank_id: string | null; description: string; status: 'open' | 'in_progress' | 'resolved'; created_at: string; title?: string; category?: string; has_photo?: boolean; source?: 'demo_seed' | 'local_report'; alert_context?: string; latitude: number; longitude: number }
export interface IncidentDetail extends Incident { history: { status: Incident['status']; created_at: string }[] }
export interface ReportInput { title: string; description: string; category: string; sector_id: string; tank_id: string | null; latitude: number; longitude: number; alert_id?: string; photo_base64?: string }
export interface Overview {
  data_source: 'synthetic'
  incident_storage?: 'sqlite' | null
  summary: { residential: { id: string; name: string }; sectors: number; tanks: number; sensors: number;
    sensors_with_readings: number; open_incidents: number; active_alerts: number; latest_measured_at: string | null }
  sectors: { id: string; name: string }[]; tanks: Tank[]; sensors: Sensor[]; alerts: Alert[]; incidents: Incident[]
}
export interface History { data_source: 'synthetic'; sensor_id: string; unit: '%' | 'L/min'; items: Reading[]; has_more: boolean }

async function request(path: string, signal: AbortSignal, body?: object, method = 'POST', idempotencyKey?: string): Promise<unknown> {
  const baseUrl = import.meta.env.VITE_API_BASE_URL
  if (!baseUrl) throw new Error('Configura VITE_API_BASE_URL para conectar con FastAPI.')
  const response = await fetch(`${baseUrl.replace(/\/$/, '')}/monitoring/${path}`, {
    signal, ...(body ? { method, headers: { 'Content-Type': 'application/json', ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}) }, body: JSON.stringify(body) } : {}),
  })
  if (!response.ok) throw new Error('FastAPI no está disponible o el modo local no está habilitado.')
  if (response.headers.get('X-AquaSmart-Source') !== 'local') throw new Error('Se requiere la fuente local explícita.')
  return response.json()
}

export async function createReport(input: ReportInput, signal: AbortSignal, idempotencyKey?: string): Promise<IncidentDetail> {
  return await request('incidents', signal, input, 'POST', idempotencyKey) as IncidentDetail
}
export async function fetchIncident(id: string, signal: AbortSignal): Promise<IncidentDetail> {
  return await request(`incidents/${encodeURIComponent(id)}`, signal) as IncidentDetail
}
export async function advanceIncident(incident: Incident, signal: AbortSignal): Promise<IncidentDetail> {
  return await request(`incidents/${encodeURIComponent(incident.id)}/status`, signal,
    { expected_status: incident.status, status: incident.status === 'open' ? 'in_progress' : 'resolved' }, 'PATCH') as IncidentDetail
}
export function incidentPhotoUrl(id: string): string {
  return `${import.meta.env.VITE_API_BASE_URL.replace(/\/$/, '')}/monitoring/incidents/${encodeURIComponent(id)}/photo`
}

function isObject(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === 'object' }

export async function fetchOverview(signal: AbortSignal): Promise<Overview> {
  const data = await request('overview', signal)
  if (!isObject(data) || data.data_source !== 'synthetic' || !isObject(data.summary)
      || !isObject(data.summary.residential) || typeof data.summary.residential.name !== 'string'
      || !['sectors', 'tanks', 'sensors', 'incidents', 'alerts'].every(key => Array.isArray(data[key]))
      || !['sectors', 'tanks', 'sensors', 'sensors_with_readings', 'open_incidents', 'active_alerts']
        .every(key => typeof (data.summary as Record<string, unknown>)[key] === 'number')) {
    throw new Error('FastAPI devolvió un resumen no válido.')
  }
  return data as unknown as Overview
}

export async function fetchHistory(sensorId: string, signal: AbortSignal): Promise<History> {
  const data = await request(`sensors/${encodeURIComponent(sensorId)}/readings?limit=200`, signal)
  if (!isObject(data) || data.sensor_id !== sensorId || data.data_source !== 'synthetic'
      || !Array.isArray(data.items) || !['%', 'L/min'].includes(String(data.unit))
      || !data.items.every((item: unknown) => isObject(item) && typeof item.value === 'number'
        && Number.isFinite(item.value) && typeof item.measured_at === 'string' && Number.isFinite(Date.parse(item.measured_at)))) {
    throw new Error('FastAPI devolvió un historial no válido.')
  }
  return data as unknown as History
}

export interface MapPoint {
  id: string
  kind: 'residential' | 'sector' | 'tank' | 'sensor' | 'incident'
  label: string
  latitude: number
  longitude: number
  status: 'normal' | 'warning' | 'critical'
  description: string
}
export type Scenario = 'normal' | 'low_level' | 'leak' | 'offline'
export interface SimulationState {
  running: boolean
  scenario: Scenario
  tick_count: number
  interval_seconds: number
  last_error: string | null
  rules: { low_level_percent: number; recovery_level_percent: number; outlet_threshold_lpm: number;
    imbalance_threshold_lpm: number; imbalance_ticks: number; offline_seconds: number }
}

export async function fetchMap(signal: AbortSignal): Promise<MapPoint[]> {
  const data = await request('map', signal)
  if (!Array.isArray(data) || !data.every(item => isObject(item)
      && typeof item.id === 'string' && typeof item.label === 'string'
      && ['residential', 'sector', 'tank', 'sensor', 'incident'].includes(String(item.kind))
      && typeof item.latitude === 'number' && Number.isFinite(item.latitude) && Math.abs(item.latitude) <= 90
      && typeof item.longitude === 'number' && Number.isFinite(item.longitude) && Math.abs(item.longitude) <= 180
      && ['normal', 'warning', 'critical'].includes(String(item.status)) && typeof item.description === 'string')) {
    throw new Error('Respuesta de mapa no válida')
  }
  return data as MapPoint[]
}

function simulationState(data: unknown): SimulationState {
  if (!isObject(data) || typeof data.running !== 'boolean' || typeof data.tick_count !== 'number'
      || !['normal', 'low_level', 'leak', 'offline'].includes(String(data.scenario)) || !isObject(data.rules)
      || !['low_level_percent', 'recovery_level_percent', 'outlet_threshold_lpm', 'imbalance_threshold_lpm', 'imbalance_ticks', 'offline_seconds']
        .every(key => typeof (data.rules as Record<string, unknown>)[key] === 'number')) {
    throw new Error('Estado del simulador no válido')
  }
  return data as unknown as SimulationState
}
export async function fetchSimulation(signal: AbortSignal): Promise<SimulationState> {
  return simulationState(await request('simulation', signal))
}
export async function controlSimulation(action: 'start' | 'pause' | 'reset', scenario: Scenario, signal: AbortSignal): Promise<SimulationState> {
  return simulationState(await request('simulation', signal, { action, scenario }))
}

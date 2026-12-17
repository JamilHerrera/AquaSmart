import { cleanup,render,screen } from '@testing-library/react'
import { afterEach,expect,it } from 'vitest'
import type { Overview } from '../api/monitoring'
import { TankDiagnostics } from './TankDiagnostics'
import { tankTelemetry } from './tankTelemetry'
const data: Overview={data_source:'synthetic',summary:{residential:{id:'r',name:'Demo'},tanks:1,sectors:1,sensors:1,sensors_with_readings:1,active_alerts:0,open_incidents:0,latest_measured_at:null},tanks:[],sectors:[],incidents:[],alerts:[],sensors:[{id:'s',tank_id:'t',name:'Nivel',measurement_kind:'level',flow_role:null,status:'enabled',unit:'%',latest_reading:{id:'r',sensor_id:'s',value:0,source:'simulated',measured_at:'2026-12-17T12:00:00Z',received_at:'2026-12-17T12:00:00Z'}}]}
afterEach(cleanup)
it('does not invent a numeric low-level rule in the frontend',()=>{expect(tankTelemetry(data,'t').level.state).toBe('normal')})
it('uses server critical alerts and human-inspection wording without inventing a leak location',()=>{
  const input={...data,alerts:[{id:'a',sensor_id:'s',severity:'critical' as const,opened_at:'2026-12-17T12:00:00Z',closed_at:null,message:'Alerta del backend'}]}
  render(<TankDiagnostics data={input} tankId="t" />)
  expect(screen.getByText(/Condición crítica/)).toBeTruthy();expect(screen.getByText('Alerta del backend')).toBeTruthy();expect(screen.getByText(/requiere inspección humana/)).toBeTruthy()
})
it('treats offline flow as unavailable, keeping actual zero distinct',()=>{
  const sensor={...data.sensors[0],measurement_kind:'flow' as const,flow_role:'outlet' as const,unit:'L/min' as const,telemetry_status:'offline' as const}
  expect(tankTelemetry({...data,sensors:[sensor]},'t').outlet.value).toBeNull()
  expect(tankTelemetry({...data,sensors:[{...sensor,telemetry_status:'online'}]},'t').outlet.value).toBe(0)
})

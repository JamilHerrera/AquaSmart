import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Overview } from '../api/monitoring'
import { SensorInspector } from './SensorInspector'
import { resolveSensor, sensorRoles } from './sensorRoles'
afterEach(cleanup)
function data(value: number | null=0): Overview {
  return {data_source:'synthetic',summary:{residential:{id:'r',name:'Demo'},tanks:2,sectors:1,sensors:4,sensors_with_readings:3,active_alerts:1,open_incidents:0,latest_measured_at:null},sectors:[],tanks:[],incidents:[],alerts:[{id:'a',sensor_id:'inlet',message:'Alerta de entrada',severity:'warning',opened_at:'2026-12-17T12:00:00Z',closed_at:null}],sensors:[...sensorRoles.map(role=>({id:role,tank_id:'t',name:`Nombre ${role}`,measurement_kind:role==='level'?'level' as const:'flow' as const,flow_role:role==='level'?null:role,status:'enabled' as const,unit:role==='level'?'%' as const:'L/min' as const,telemetry_status:'offline' as const,latest_reading:value===null?null:{id:'reading',sensor_id:role,value,source:'simulated' as const,measured_at:'2026-12-17T12:00:00Z',received_at:'2026-12-17T12:00:00Z'}})),{id:'other',tank_id:'other-tank',name:'Sensor ajeno',measurement_kind:'level',flow_role:null,status:'enabled',unit:'%',latest_reading:null}]}
}
it.each(sensorRoles)('resolves %s by tank and measurement function rather than list order',role=>{
  const input=data();expect(resolveSensor([...input.sensors].reverse(),'t',role)?.id).toBe(role)
  expect(resolveSensor(input.sensors,'missing',role)).toBeNull()
})
it('distinguishes zero from absent data and updates the selected sensor without fetch',()=>{
  const fetch=vi.fn();vi.stubGlobal('fetch',fetch)
  const selection={tankId:'t',role:'level' as const},view=render(<SensorInspector data={data()} tankId="t" selection={selection} onSelect={()=>{}} />)
  expect(within(screen.getByRole('region',{name:'Sensor seleccionado'})).getByText('0')).toBeTruthy()
  expect(screen.getByText('Sin comunicación')).toBeTruthy();expect(view.container.querySelector('time')?.dateTime).toBe('2026-12-17T12:00:00Z')
  view.rerender(<SensorInspector data={data(65)} tankId="t" selection={selection} onSelect={()=>{}} />);expect(screen.getByText('65')).toBeTruthy()
  view.rerender(<SensorInspector data={data(null)} tankId="t" selection={selection} onSelect={()=>{}} />)
  expect(screen.getByText('Sin lectura disponible')).toBeTruthy();expect(screen.getByText('Fecha no disponible')).toBeTruthy();expect(fetch).not.toHaveBeenCalled();vi.unstubAllGlobals()
})
it('shows only alerts of the selected sensor and clears stale tank selection',()=>{
  const view=render(<SensorInspector data={data()} tankId="t" selection={{tankId:'t',role:'inlet'}} onSelect={()=>{}} />)
  expect(screen.getByText(/Alerta de entrada/)).toBeTruthy()
  view.rerender(<SensorInspector data={data()} tankId="other-tank" selection={{tankId:'t',role:'inlet'}} onSelect={()=>{}} />)
  expect(screen.queryByText(/Alerta de entrada/)).toBeNull();expect(screen.queryByText('Nombre inlet')).toBeNull()
})
it('provides native accessible selection and explicit deselection without assuming connectivity',()=>{
  const select=vi.fn(),input=data();input.sensors[0].telemetry_status=undefined
  render(<SensorInspector data={input} tankId="t" selection={{tankId:'t',role:'level'}} onSelect={select} />)
  expect(screen.getByRole('group',{name:'Seleccionar sensor'})).toBeTruthy();expect(screen.getByText('No informada')).toBeTruthy()
  fireEvent.click(screen.getByRole('button',{name:'Sensor de caudal de salida'}));expect(select).toHaveBeenLastCalledWith('outlet')
  fireEvent.click(screen.getByRole('button',{name:'Deseleccionar sensor'}));expect(select).toHaveBeenLastCalledWith(null)
})
it('fails closed for duplicate backend associations',()=>{
  const input=data();input.sensors.push({...input.sensors[0],id:'duplicate'})
  render(<SensorInspector data={input} tankId="t" selection={{tankId:'t',role:'level'}} onSelect={()=>{}} />)
  expect(screen.getByText(/No hay un sensor único/)).toBeTruthy();expect(screen.queryByText('0')).toBeNull()
})

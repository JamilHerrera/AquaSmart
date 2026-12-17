import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Overview } from '../../api/monitoring'
import { TankScanner } from './TankScanner'
import { markerTankIds } from './selection'
import { startCamera, type FrameResult } from './camera'
import { createOverlay } from './overlay'
import { safePose } from './pose'
vi.mock('./camera', () => ({ startCamera: vi.fn() }))
vi.mock('./overlay', () => ({ createOverlay: vi.fn() }))
vi.mock('./pose', () => ({ safePose: vi.fn() }))
const pose = { rotation:[[1,0,0],[0,1,0],[0,0,1]],translation:[0,0,3] }
let callback: (frame: FrameResult) => void
let camera: ReturnType<typeof startCamera>
let overlay: ReturnType<typeof createOverlay>
function data(level = 35): Overview {
  const tanks = Object.values(markerTankIds).map((id,i) => ({id,name:`Tanque ${i}`,sector_id:'s',capacity_m3:50}))
  return {data_source:'synthetic',summary:{residential:{id:'r',name:'Demo'},tanks:3,sectors:1,sensors:3,sensors_with_readings:3,open_incidents:0,active_alerts:0,latest_measured_at:null},tanks,sectors:[],incidents:[],alerts:[],sensors:tanks.map((tank,i) => ({id:`s${i}`,tank_id:tank.id,name:'Nivel',measurement_kind:'level',flow_role:null,status:'enabled',unit:'%',latest_reading:{id:'r',sensor_id:`s${i}`,value:level+i,source:'simulated',measured_at:'2026-12-15T12:00:00Z',received_at:'2026-12-15T12:00:00Z'}}))}
}
function frame(ids: number[]): FrameResult { return {markers:ids.map(id => ({id,corners:[{x:0,y:0},{x:100,y:0},{x:100,y:100},{x:0,y:100}],hammingDistance:0})),fps:20,processingMs:15,width:640,height:480,capture:'640 × 480',pose:null} }
beforeEach(() => {
  vi.clearAllMocks()
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value: function(this: HTMLDialogElement) { this.setAttribute('open','') } })
  camera = {ready:Promise.resolve(),stop:vi.fn()}; overlay = {show:vi.fn(),hide:vi.fn(),stop:vi.fn()}
  vi.mocked(startCamera).mockImplementation((_video,_canvas,onFrame) => {callback=onFrame;return camera})
  vi.mocked(createOverlay).mockReturnValue(overlay)
  vi.mocked(safePose).mockReturnValue(pose)
})
afterEach(() => {cleanup();vi.unstubAllGlobals()})
it('requires explicit activation and preserves the camera-free entry state', () => {
  render(<TankScanner data={data()} onClose={() => {}} />)
  expect(startCamera).not.toHaveBeenCalled()
  expect(screen.getByRole('status').textContent).toBe('Cámara apagada.')
  expect(screen.getAllByRole('button', {name:/Descargar ID/})).toHaveLength(3)
})
it('clears selection on marker switch, loss, ambiguity and stop without reviving an old callback',()=>{
  overlay.selectSensor=vi.fn()
  render(<TankScanner data={data()} onClose={()=>{}} />)
  expect((screen.getByRole('button',{name:'Sensor de nivel'}) as HTMLButtonElement).disabled).toBe(true)
  fireEvent.click(screen.getByRole('button',{name:'Activar cámara'}))
  act(()=>{callback(frame([0]));callback(frame([0]))})
  const fromModel=vi.mocked(createOverlay).mock.calls[0][1]?.onSensorSelect
  act(()=>fromModel?.('level',markerTankIds[0]))
  expect(screen.getByText('Seleccionado: Nivel.')).toBeTruthy()
  act(()=>{callback(frame([1]));callback(frame([1]))})
  expect(screen.queryByText('Seleccionado: Nivel.')).toBeNull()
  fireEvent.click(screen.getByRole('button',{name:'Sensor de nivel'}));expect(overlay.selectSensor).toHaveBeenLastCalledWith('level')
  act(()=>callback(frame([])))
  act(()=>fromModel?.('level',markerTankIds[1]))
  act(()=>{callback(frame([1]));callback(frame([1]))})
  expect(screen.queryByText('Seleccionado: Nivel.')).toBeNull()
  fireEvent.click(screen.getByRole('button',{name:'Sensor de nivel'}))
  act(()=>callback(frame([0,1])))
  expect(screen.queryByText('Seleccionado: Nivel.')).toBeNull()
  fireEvent.click(screen.getByRole('button',{name:'Detener cámara'}))
  act(()=>fromModel?.('level',markerTankIds[1]))
  expect(screen.queryByText('Seleccionado: Nivel.')).toBeNull()
})
it('applies the selected model mode on camera start and changes it without restarting capture', () => {
  overlay.setViewMode=vi.fn()
  render(<TankScanner data={data()} onClose={()=>{}} />)
  fireEvent.click(screen.getByRole('button',{name:'Sensores'}))
  fireEvent.click(screen.getByRole('button',{name:'Activar cámara'}))
  expect(overlay.setViewMode).toHaveBeenLastCalledWith('sensors')
  fireEvent.click(screen.getByRole('button',{name:'Exterior'}))
  expect(overlay.setViewMode).toHaveBeenLastCalledWith('exterior')
  expect(startCamera).toHaveBeenCalledOnce();expect(createOverlay).toHaveBeenCalledOnce()
})
it('switches model and readings by marker and reuses updated Overview without fetch', async () => {
  const fetch = vi.fn();vi.stubGlobal('fetch',fetch)
  const view = render(<TankScanner data={data()} onClose={() => {}} />)
  fireEvent.click(screen.getByRole('button',{name:'Activar cámara'}))
  for (const id of [0,1,2]) {
    act(() => {callback(frame([id]));callback(frame([id]))})
    expect(overlay.show).toHaveBeenLastCalledWith(pose,640,480,markerTankIds[id],35+id)
    expect(screen.getByRole('region',{name:'Tanque identificado'}).textContent).toContain(`Tanque ${id}`)
  }
  view.rerender(<TankScanner data={data(70)} onClose={() => {}} />)
  act(() => callback(frame([2])))
  expect(overlay.show).toHaveBeenLastCalledWith(pose,640,480,markerTankIds[2],72)
  expect(startCamera).toHaveBeenCalledOnce();expect(fetch).not.toHaveBeenCalled()
})
it('hides model and tank data on loss, multiple physical markers or ambiguous pose and recovers', () => {
  render(<TankScanner data={data()} onClose={() => {}} />)
  fireEvent.click(screen.getByRole('button',{name:'Activar cámara'}))
  for (const ids of [[],[0,0],[0,1],[99]]) {
    act(() => {callback(frame([0]));callback(frame([0]));callback(frame(ids))})
    expect(screen.getByRole('region',{name:'Tanque identificado'}).textContent).toContain('No hay un tanque')
    expect(overlay.hide).toHaveBeenCalled()
  }
  vi.mocked(safePose).mockReturnValue(null)
  act(() => callback(frame([1])))
  expect(screen.getByRole('status').textContent).toContain('Pose ambigua')
  vi.mocked(safePose).mockReturnValue(pose)
  act(() => {callback(frame([2]));callback(frame([2]))})
  expect(screen.getByRole('region',{name:'Tanque identificado'}).textContent).toContain('Tanque 2')
})
it('stops all owned resources and ignores obsolete callbacks after unmount', () => {
  const view=render(<TankScanner data={data()} onClose={() => {}} />)
  fireEvent.click(screen.getByRole('button',{name:'Activar cámara'}));view.unmount()
  callback(frame([0]));callback(frame([0]))
  expect(camera.stop).toHaveBeenCalled();expect(overlay.stop).toHaveBeenCalled();expect(overlay.show).not.toHaveBeenCalled()
})
it('reports denied permission without exposing the internal exception', async () => {
  camera.ready=Promise.reject(new DOMException('private diagnostic','NotAllowedError'))
  render(<TankScanner data={data()} onClose={() => {}} />)
  fireEvent.click(screen.getByRole('button',{name:'Activar cámara'}))
  await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Permiso de cámara rechazado'))
  expect(screen.queryByText('private diagnostic')).toBeNull();expect(overlay.stop).toHaveBeenCalled()
})
it('releases camera and GPU on pagehide rather than retaining an active cached page', () => {
  render(<TankScanner data={data()} onClose={() => {}} />)
  fireEvent.click(screen.getByRole('button',{name:'Activar cámara'}))
  act(() => { window.dispatchEvent(new Event('pagehide')) })
  expect(camera.stop).toHaveBeenCalled();expect(overlay.stop).toHaveBeenCalled()
  expect(screen.getByRole('status').textContent).toBe('Cámara apagada.')
})
it('keeps video and projected overlay at the actual processing aspect ratio', () => {
  const view = render(<TankScanner data={data()} onClose={() => {}} />)
  fireEvent.click(screen.getByRole('button',{name:'Activar cámara'}))
  act(() => callback({...frame([0]),width:640,height:360}))
  expect((view.container.querySelector('.scanner-stage') as HTMLElement).style.aspectRatio).toBe('640 / 360')
})

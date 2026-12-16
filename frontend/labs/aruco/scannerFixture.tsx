// Imported only by the isolated Edge verifier, never by the application entry.
import { createRoot } from 'react-dom/client'
import { TankScanner } from '../../src/ar/aruco/TankScanner'
import { TankViewer } from '../../src/ar/TankViewer'
import { markerTankIds } from '../../src/ar/aruco/selection'
import type { Overview } from '../../src/api/monitoring'
export function mountScanner(viewer = false) {
  const container = document.createElement('div'); document.body.append(container)
  const root = createRoot(container)
  const tanks = Object.values(markerTankIds).map((id,i) => ({id,name:`Tanque sintético ${i}`,sector_id:'s',capacity_m3:50}))
  function updateLevel(level: number) {
    const data: Overview = {data_source:'synthetic',summary:{residential:{id:'r',name:'Fixture aislado'},tanks:3,sectors:1,sensors:3,sensors_with_readings:3,open_incidents:0,active_alerts:0,latest_measured_at:null},tanks,sectors:[],incidents:[],alerts:[],sensors:tanks.map((tank,i) => ({id:`s${i}`,tank_id:tank.id,name:'Nivel',measurement_kind:'level',flow_role:null,status:'enabled',unit:'%',latest_reading:{id:'r',sensor_id:`s${i}`,value:level+i,source:'simulated',measured_at:'2026-12-15T12:00:00Z',received_at:'2026-12-15T12:00:00Z'}}))}
    const close=()=>{root.unmount();container.remove()}
    root.render(viewer ? <TankViewer tank={data.tanks[0]} data={data} onClose={close} /> : <TankScanner data={data} onClose={close} />)
  }
  updateLevel(35)
  return {updateLevel}
}

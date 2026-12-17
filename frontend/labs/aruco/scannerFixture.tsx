// Imported only by the isolated Edge verifier, never by the application entry.
import { createRoot } from 'react-dom/client'
import { TankScanner } from '../../src/ar/aruco/TankScanner'
import { TankViewer } from '../../src/ar/TankViewer'
import { markerTankIds } from '../../src/ar/aruco/selection'
import type { Overview } from '../../src/api/monitoring'
import { sensorRoles } from '../../src/ar/sensorRoles'
export function mountScanner(viewer = false) {
  const container = document.createElement('div'); document.body.append(container)
  const root = createRoot(container)
  const tanks = Object.values(markerTankIds).map((id,i) => ({id,name:`Tanque sintético ${i}`,sector_id:'s',capacity_m3:50}))
  function updateLevel(level: number | null) {
    const sensors: Overview['sensors']=tanks.flatMap((tank,i)=>sensorRoles.map(role=>{
      const id=role==='level'?`s${i}`:`${role}-${i}`
      return {id,tank_id:tank.id,name:`${role} ${i}`,measurement_kind:role==='level'?'level':'flow',flow_role:role==='level'?null:role,status:'enabled',unit:role==='level'?'%':'L/min',telemetry_status:'online',latest_reading:level===null?null:{id:'r',sensor_id:id,value:role==='level'?level+i:role==='inlet'?20+i:10+i,source:'simulated',measured_at:'2026-12-15T12:00:00Z',received_at:'2026-12-15T12:00:00Z'}}
    }))
    const data: Overview = {data_source:'synthetic',summary:{residential:{id:'r',name:'Fixture aislado'},tanks:3,sectors:1,sensors:9,sensors_with_readings:level===null?0:9,open_incidents:0,active_alerts:0,latest_measured_at:null},tanks,sectors:[],incidents:[],alerts:[],sensors}
    const close=()=>{root.unmount();container.remove()}
    root.render(viewer ? <TankViewer tank={data.tanks[0]} data={data} onClose={close} /> : <TankScanner data={data} onClose={close} />)
  }
  updateLevel(35)
  return {updateLevel}
}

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
  let currentLevel: number | null=35
  let visual={inlet:20 as number|null,outlet:10 as number|null,running:true,offline:false,critical:false}
  function updateLevel(level: number | null) {
    currentLevel=level
    const sensors: Overview['sensors']=tanks.flatMap((tank,i)=>sensorRoles.map(role=>{
      const id=role==='level'?`s${i}`:`${role}-${i}`
      const value=role==='level'?level===null?null:level+i:visual[role]
      return {id,tank_id:tank.id,name:`${role} ${i}`,measurement_kind:role==='level'?'level':'flow',flow_role:role==='level'?null:role,status:'enabled',unit:role==='level'?'%':'L/min',telemetry_status:visual.offline && role==='outlet'?'offline':'online',latest_reading:level===null || value===null?null:{id:'r',sensor_id:id,value,source:'simulated',measured_at:'2026-12-15T12:00:00Z',received_at:'2026-12-15T12:00:00Z'}}
    }))
    const data: Overview = {data_source:'synthetic',summary:{residential:{id:'r',name:'Fixture aislado'},tanks:3,sectors:1,sensors:9,sensors_with_readings:level===null?0:9,open_incidents:0,active_alerts:0,latest_measured_at:null},tanks,sectors:[],incidents:[],alerts:[],sensors}
    const close=()=>{root.unmount();container.remove()}
    if(visual.critical)data.alerts=[{id:'critical',sensor_id:'s0',severity:'critical',rule_code:'low_level',message:'Fixture: alerta crítica del servidor',opened_at:'2026-12-15T12:00:00Z',closed_at:null}]
    root.render(viewer ? <TankViewer tank={data.tanks[0]} data={data} running={visual.running} onClose={close} /> : <TankScanner data={data} running={visual.running} onClose={close} />)
  }
  updateLevel(35)
  return {updateLevel,setVisual(options:Partial<typeof visual>){visual={...visual,...options};updateLevel(currentLevel)}}
}

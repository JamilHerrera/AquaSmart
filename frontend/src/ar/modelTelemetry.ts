import { Group, Mesh, MeshStandardMaterial } from 'three'
import { highlightSensor } from './modelSensors'
import { sensorDefinitions, sensorRoles } from './sensorRoles'
import type { TankTelemetry } from './tankTelemetry'
export function applyTelemetry(model: Group,telemetry: TankTelemetry) {
  for(const role of sensorRoles){
    const state=telemetry[role].state
    model.getObjectByName(sensorDefinitions[role].group)?.traverse(object=>{
      if(!(object instanceof Mesh))return
      const material=object.material as MeshStandardMaterial
      if(material.userData.role!=='sensor')return
      material.color.setHex(state==='critical'?0xd46a6a:state==='warning'?0xc8a35c:state==='offline'?0x8a969e:material.userData.baseColor)
      material.userData.visualState=state
    })
  }
  const water=model.getObjectByName('water') as Mesh
  ;(water.material as MeshStandardMaterial).color.setHex(telemetry.level.state==='critical'?0xb36c76:0x368ac0)
  highlightSensor(model,model.userData.selectedSensor??null)
}

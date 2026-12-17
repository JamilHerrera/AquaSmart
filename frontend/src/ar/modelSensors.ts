import { Group, Mesh, MeshStandardMaterial } from 'three'
import { sensorDefinitions, sensorRoles, type SensorRole } from './sensorRoles'

/** Existing per-sensor materials are reused; selection allocates no GPU resources. */
export function highlightSensor(model: Group, selected: SensorRole | null) {
  model.userData.selectedSensor = selected
  for (const role of sensorRoles) {
    model.getObjectByName(sensorDefinitions[role].group)?.traverse(object => {
      if (!(object instanceof Mesh)) return
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        if (!(material instanceof MeshStandardMaterial) || material.userData.role !== 'sensor') continue
        if (role === selected) { material.emissive.set(0xd8f8ff); material.emissiveIntensity = .8 }
        else { material.emissive.copy(material.color); material.emissiveIntensity = model.userData.viewMode === 'sensors' ? .5 : ['critical','warning'].includes(material.userData.visualState) ? .35 : 0 }
      }
    })
  }
}

import { DirectionalLight, HemisphereLight, Scene } from 'three'
/** No textures, shadow maps or environment downloads; shared by desktop and AR. */
export function addTankLighting(scene: Scene) {
  scene.add(new HemisphereLight(0xeaf5ff,0x52616b,2))
  const key = new DirectionalLight(0xffffff,3);key.position.set(2,4,3);scene.add(key)
  const fill = new DirectionalLight(0x9dc3d8,1.4);fill.position.set(-3,1,-2);scene.add(fill)
}

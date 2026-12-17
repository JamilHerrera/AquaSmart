import { ConeGeometry, Group, InstancedMesh, MeshBasicMaterial, Object3D, Vector3 } from 'three'

/** Limited illustrative speed in cycles/s; not a physical velocity or pipe model. */
export function flowSpeed(value: number | null) { return value===null || !Number.isFinite(value) || value<=0 ? 0 : .08+Math.min(value,40)/40*.4 }
export function createFlowVisual(model: Group) {
  const shape=new ConeGeometry(.022,.065,5)
  const inlet=new InstancedMesh(shape,new MeshBasicMaterial({color:0x86c9e5,transparent:true,opacity:.8}),3)
  const outlet=new InstancedMesh(shape,new MeshBasicMaterial({color:0xc1d9e7,transparent:true,opacity:.8}),3)
  inlet.name='inlet-flow';outlet.name='outlet-flow';model.add(inlet,outlet)
  const transform=new Object3D(),axis=new Vector3(0,1,0),direction=new Vector3()
  let phases=[0,0]
  function step(seconds: number,values: [number|null,number|null],reduced: boolean) {
    for(const [index,mesh] of [inlet,outlet].entries()){
      const value=values[index],speed=flowSpeed(value)
      phases[index]=(phases[index]+(reduced?0:speed*Math.min(.1,Math.max(0,seconds))))%1
      const surface=mesh.material as MeshBasicMaterial;surface.opacity=value===null?.18:speed===0?.45:.9
      for(let i=0;i<3;i++){
        // Arrows run just outside the pipe skin so all three modes remain readable.
        const t=(phases[index]+i/3)%1,sign=index===0?-1:1
        transform.position.set(sign*(index===0?.87-.4*t:.47+.4*t),index===0?.72:.16,.065)
        direction.set(1,0,0)
        transform.quaternion.setFromUnitVectors(axis,direction);transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix)
      }
      mesh.instanceMatrix.needsUpdate=true
      mesh.userData.phase=phases[index];mesh.userData.flow=value
    }
  }
  step(0,[null,null],true)
  return {step}
}

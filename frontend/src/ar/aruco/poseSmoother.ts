import { Matrix4, Quaternion, Vector3 } from 'three'
/** Filters only current trusted samples; never holds a pose through loss/ambiguity. */
export class PoseSmoother {
  private position=new Vector3()
  private rotation=new Quaternion()
  private targetPosition=new Vector3()
  private targetRotation=new Quaternion()
  private scale=new Vector3()
  private matrix=new Matrix4()
  private last: number | null=null
  reset(){this.last=null}
  sample(target: Matrix4,now: number,reduced=false) {
    target.decompose(this.targetPosition,this.targetRotation,this.scale)
    const elapsed=this.last===null?Infinity:Math.max(0,now-this.last)
    const snap=reduced || elapsed>150 || this.position.distanceTo(this.targetPosition)>.75 || this.rotation.angleTo(this.targetRotation)>Math.PI/4
    const alpha=snap?1:1-Math.exp(-elapsed/45)
    this.position.lerp(this.targetPosition,alpha);this.rotation.slerp(this.targetRotation,alpha);this.last=now
    return this.matrix.compose(this.position,this.rotation,this.scale)
  }
}

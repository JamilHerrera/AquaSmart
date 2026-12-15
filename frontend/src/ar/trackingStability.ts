import { Group, Matrix4, Quaternion, Vector3 } from 'three'

export type TrackingState = 'searching' | 'detected' | 'lost'
export const trackingPolicy = { confidence: .6, confirmationFrames: 3, confirmationGapMs: 250, lossMs: 180, confirmationHoldMs: 300, smoothingMs: 70, arScale: .6 } as const

/** ARToolkit5 0.3.2: PATTERN_MARKER=0, UNKNOWN_MARKER=-1, BARCODE_MARKER=1. */
export function isSelectedPattern(data: { type?: number; marker?: { idPatt?: number } }, markerId: number) {
  return data.type === 0 && data.marker?.idPatt === markerId
}

/** A short, bounded hold and quaternion interpolation; never extrapolates a pose. */
export class TrackingStability {
  state: TrackingState = 'searching'
  private hits = 0
  private lastHit = -Infinity
  private lastConfirmed = -Infinity
  private lastStep = -Infinity
  private targetPosition = new Vector3()
  private targetRotation = new Quaternion()
  private targetScale = new Vector3()
  constructor(private anchor: Group) { anchor.visible = false }

  sample(matrix: Matrix4 | null, now: number) {
    this.expire(now)
    if (!matrix) { this.hits = 0; return }
    this.hits = now - this.lastHit <= trackingPolicy.confirmationGapMs ? this.hits + 1 : 1
    this.lastHit = now
    if (this.hits >= trackingPolicy.confirmationFrames) this.lastConfirmed = now
    matrix.decompose(this.targetPosition, this.targetRotation, this.targetScale)
    if (this.state !== 'detected' && this.hits >= trackingPolicy.confirmationFrames) {
      this.state = 'detected'
      this.anchor.position.copy(this.targetPosition)
      this.anchor.quaternion.copy(this.targetRotation)
      this.anchor.scale.copy(this.targetScale)
      this.anchor.visible = true
      this.lastStep = now
    }
  }

  step(now: number) {
    this.expire(now)
    if (!this.anchor.visible) return
    const alpha = 1 - Math.exp(-Math.max(0, now - this.lastStep) / trackingPolicy.smoothingMs)
    this.anchor.position.lerp(this.targetPosition, alpha)
    this.anchor.quaternion.slerp(this.targetRotation, alpha)
    this.anchor.scale.lerp(this.targetScale, alpha)
    this.lastStep = now
  }

  private expire(now: number) {
    if (this.state === 'detected' && (now - this.lastHit >= trackingPolicy.lossMs || now - this.lastConfirmed >= trackingPolicy.confirmationHoldMs)) {
      this.state = 'lost'
      this.hits = 0
      this.anchor.visible = false
    }
  }
}

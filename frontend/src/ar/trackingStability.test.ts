import { expect, it } from 'vitest'
import { Group, Matrix4, Quaternion, Vector3 } from 'three'
import { TrackingStability, isSelectedPattern, trackingPolicy } from './trackingStability'

it('rejects unknown and barcode events even when they carry a previous pattern id', () => {
  expect(isSelectedPattern({type:-1,marker:{idPatt:7}},7)).toBe(false)
  expect(isSelectedPattern({type:1,marker:{idPatt:7}},7)).toBe(false)
  expect(isSelectedPattern({type:0,marker:{idPatt:8}},7)).toBe(false)
  expect(isSelectedPattern({type:0,marker:{idPatt:7}},7)).toBe(true)
})

function acquire(tracker: TrackingStability, pose = new Matrix4()) {
  tracker.sample(pose, 0); tracker.sample(pose, 34); tracker.sample(pose, 68)
}
it('requires three consecutive detections and never accepts isolated matches', () => {
  const anchor = new Group(), tracker = new TrackingStability(anchor)
  tracker.sample(new Matrix4(), 0); tracker.sample(null, 34); tracker.sample(new Matrix4(), 68)
  expect(anchor.visible).toBe(false)
  tracker.sample(new Matrix4(), 102); tracker.sample(new Matrix4(), 136)
  expect(anchor.visible).toBe(true)
  expect(tracker.state).toBe('detected')
  expect(trackingPolicy.confidence).toBe(.6)
})
it('briefly holds a pose but expires it even when the camera stops producing frames', () => {
  const anchor = new Group(), tracker = new TrackingStability(anchor)
  acquire(tracker)
  tracker.sample(null, 102); tracker.step(247)
  expect(anchor.visible).toBe(true)
  tracker.step(248)
  expect(anchor.visible).toBe(false)
  expect(tracker.state).toBe('lost')
})
it('does not accumulate old detections and confirms reacquisition again', () => {
  const anchor = new Group(), tracker = new TrackingStability(anchor)
  tracker.sample(new Matrix4(), 0); tracker.sample(new Matrix4(), 300)
  expect(anchor.visible).toBe(false)
  tracker.sample(new Matrix4(), 334); tracker.sample(new Matrix4(), 368)
  tracker.step(600)
  tracker.sample(new Matrix4(), 601); tracker.sample(new Matrix4(), 635)
  expect(anchor.visible).toBe(false)
  tracker.sample(new Matrix4(), 669)
  expect(anchor.visible).toBe(true)
})
it('smooths translation and rotation without overshoot and converges promptly', () => {
  const anchor = new Group(), tracker = new TrackingStability(anchor)
  acquire(tracker)
  const target = new Quaternion().setFromAxisAngle(new Vector3(0,1,0), Math.PI / 2)
  const pose = new Matrix4().compose(new Vector3(10,0,0), target, new Vector3(1,1,1))
  tracker.sample(pose, 102); tracker.step(138)
  expect(anchor.position.x).toBeCloseTo(10 * (1 - Math.exp(-1)))
  expect(anchor.quaternion.angleTo(target)).toBeGreaterThan(0)
  expect(anchor.quaternion.angleTo(target)).toBeLessThan(Math.PI/2)
  tracker.sample(pose, 172); tracker.step(278)
  expect(anchor.position.x).toBeGreaterThan(9.5)
  expect(anchor.position.x).toBeLessThan(10)
})
it('never lets sporadic matches indefinitely renew an unconfirmed pose', () => {
  const anchor = new Group(), tracker = new TrackingStability(anchor)
  acquire(tracker)
  for (const time of [102,170,238,306]) {
    tracker.sample(null,time)
    tracker.sample(new Matrix4(),time+20)
  }
  tracker.step(368)
  expect(anchor.visible).toBe(false)
  expect(tracker.state).toBe('lost')
})

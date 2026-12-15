import { Group, Matrix4, PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import { createTank, disposeTank, setTankLevel } from '../tankScene'
import type { Pose } from './pose'

/** Projection and CSS rectangle use the same unmirrored camera image. */
export function createOverlay(container: HTMLElement) {
  const renderer = new WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'low-power' })
  renderer.setClearColor(0, 0)
  renderer.domElement.className = 'scanner-model'
  container.append(renderer.domElement)
  const scene = new Scene(), anchor = new Group()
  const camera = new PerspectiveCamera(45, 4 / 3, .01, 100)
  const model = createTank(true)
  model.rotation.x = Math.PI / 2
  model.scale.setScalar(.6)
  anchor.add(model); scene.add(anchor); anchor.visible = false
  let stopped = false, frame = 0
  const render = () => {
    if (stopped) return
    renderer.render(scene, camera)
    renderer.domElement.dataset.rendered = 'true'
    frame = requestAnimationFrame(render)
  }
  frame = requestAnimationFrame(render)
  return {
    show(pose: Pose, width: number, height: number, tankId: string, level: number | null) {
      if (stopped) return
      camera.aspect = width / height
      camera.fov = 2 * Math.atan(height / (2 * Math.max(width, height))) * 180 / Math.PI
      camera.updateProjectionMatrix()
      renderer.setSize(width, height, false)
      const r = pose.rotation, t = pose.translation
      // POSIT: +z forward; Three: -z forward. F R F preserves handedness.
      anchor.matrixAutoUpdate = false
      anchor.matrix.copy(new Matrix4().set(r[0][0],r[0][1],-r[0][2],t[0], r[1][0],r[1][1],-r[1][2],t[1], -r[2][0],-r[2][1],r[2][2],-t[2], 0,0,0,1))
      anchor.visible = true
      setTankLevel(model, level)
      renderer.domElement.dataset.tankId = tankId
      renderer.domElement.dataset.level = String(level ?? 'unknown')
      renderer.domElement.dataset.tracked = 'true'
    },
    hide() { anchor.visible = false; renderer.domElement.dataset.tracked = 'false'; delete renderer.domElement.dataset.tankId },
    stop() {
      if (stopped) return
      stopped = true; cancelAnimationFrame(frame)
      disposeTank(model); scene.clear(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove()
    },
  }
}

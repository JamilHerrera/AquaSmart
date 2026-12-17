import { Group, Matrix4, PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import { createTank, disposeTank, setTankLevel, setTankViewMode, type TankViewMode } from '../tankScene'
import { addTankLighting } from '../sceneLighting'
import type { Pose } from './pose'
import { createSensorInteraction } from '../sensorInteraction'
import type { SensorRole } from '../sensorRoles'
import { createFlowVisual } from '../flowVisual'
import { applyTelemetry } from '../modelTelemetry'
import type { TankTelemetry } from '../tankTelemetry'
import { PoseSmoother } from './poseSmoother'

/** Projection and CSS rectangle use the same unmirrored camera image. */
export interface TankOverlay {
  show(pose: Pose, width: number, height: number, tankId: string, level: number | null): void
  hide(): void
  stop(): void
  setViewMode?(mode: TankViewMode): void
  selectSensor?(role: SensorRole | null): void
  setTelemetry?(value: TankTelemetry):void
}
export function createOverlay(container: HTMLElement, options: {onSensorSelect?(role: SensorRole | null,tankId: string | null): void;onFailure?():void} = {}): TankOverlay {
  const renderer = new WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'low-power' })
  renderer.setClearColor(0, 0)
  renderer.domElement.className = 'scanner-model'
  container.append(renderer.domElement)
  const scene = new Scene(), anchor = new Group()
  addTankLighting(scene)
  const camera = new PerspectiveCamera(45, 4 / 3, .01, 100)
  const model = createTank(true)
  const flow=createFlowVisual(model),smoother=new PoseSmoother()
  const motion=window.matchMedia?.('(prefers-reduced-motion: reduce)')
  let telemetry: TankTelemetry | null=null,lastFrame=performance.now()
  model.rotation.x = Math.PI / 2
  model.scale.setScalar(.6)
  anchor.add(model); scene.add(anchor); anchor.visible = false
  let stopped = false, frame = 0
  let currentTank: string | null = null
  const interaction=createSensorInteraction(model,camera,renderer.domElement,role=>options.onSensorSelect?.(role,currentTank),()=>anchor.visible ? currentTank : null)
  let lastWidth = 0, lastHeight = 0
  const poseMatrix = new Matrix4()
  function stop(){
    if(stopped)return
    stopped=true;cancelAnimationFrame(frame);renderer.domElement.removeEventListener('webglcontextlost',lost)
    interaction.dispose();disposeTank(model);scene.clear();renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove()
  }
  function lost(event: Event){event.preventDefault();if(!stopped){stop();options.onFailure?.()}}
  renderer.domElement.addEventListener('webglcontextlost',lost)
  const render = () => {
    if (stopped) return
    const now=performance.now()
    if(anchor.visible)flow.step((now-lastFrame)/1000,[telemetry?.inlet.value??null,telemetry?.outlet.value??null],(motion?.matches??false)||telemetry?.running===false)
    lastFrame=now
    try {renderer.render(scene, camera)}catch{stop();options.onFailure?.();return}
    renderer.domElement.dataset.rendered = 'true'
    frame = requestAnimationFrame(render)
  }
  frame = requestAnimationFrame(render)
  return {
    setTelemetry(value){if(!stopped && telemetry!==value){telemetry=value;applyTelemetry(model,value)}},
    selectSensor(role) { interaction.select(role) },
    setViewMode(mode) { if (!stopped) setTankViewMode(model,mode) },
    show(pose: Pose, width: number, height: number, tankId: string, level: number | null) {
      if (stopped) return
      if (currentTank !== tankId) { interaction.select(null);smoother.reset();currentTank=tankId }
      if (lastWidth !== width || lastHeight !== height) {
        lastWidth=width;lastHeight=height
        camera.aspect = width / height
        camera.fov = 2 * Math.atan(height / (2 * Math.max(width, height))) * 180 / Math.PI
        camera.updateProjectionMatrix()
        renderer.setSize(width, height, false)
      }
      const r = pose.rotation, t = pose.translation
      // POSIT: +z forward; Three: -z forward. F R F preserves handedness.
      anchor.matrixAutoUpdate = false
      poseMatrix.set(r[0][0],r[0][1],-r[0][2],t[0], r[1][0],r[1][1],-r[1][2],t[1], -r[2][0],-r[2][1],r[2][2],-t[2], 0,0,0,1)
      anchor.matrix.copy(smoother.sample(poseMatrix,performance.now(),motion?.matches??false))
      anchor.matrixWorldNeedsUpdate=true
      anchor.visible = true
      setTankLevel(model, level)
      renderer.domElement.dataset.tankId = tankId
      renderer.domElement.dataset.level = String(level ?? 'unknown')
      renderer.domElement.dataset.tracked = 'true'
    },
    hide() { interaction.select(null);smoother.reset();telemetry=null;currentTank=null;anchor.visible = false; renderer.domElement.dataset.tracked = 'false'; delete renderer.domElement.dataset.tankId },
    stop,
  }
}

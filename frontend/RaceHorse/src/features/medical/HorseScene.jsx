import { useLayoutEffect, useMemo, useRef } from 'react'
import { DirectionalLight, HemisphereLight, OrthographicCamera, Scene, Vector3, WebGLRenderer } from 'three'
import { buildHorse } from './horseModel.js'
import { landmarks } from './injuryLocations.js'

const width = 6.7
const height = 4.25
const tilt = .105

const center = new Vector3(.21, -1.78, 0)

function viewCamera(yaw) {
  const camera = new OrthographicCamera(-width/2, width/2, height/2, -height/2, .1, 40)
  camera.position.setFromSphericalCoords(10, Math.PI / 2 - tilt, -yaw)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  return camera
}

function createScene(canvas) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true })
  const scene = new Scene()
  const horse = buildHorse()
  horse.position.copy(center)
  const light = new DirectionalLight(0xffefde, 2.12)
  light.position.set(-4, 6, 4)
  const rim = new DirectionalLight(0xffe1bc, 2.45)
  rim.position.set(2, 4, -3)
  scene.add(horse, light, rim, new HemisphereLight(0xfff9f1, 0xe3cdb8, 1.34))
  let camera
  const observer = new ResizeObserver(() => {
    if (!canvas.clientWidth) return
    const scale = Math.min(window.devicePixelRatio * 1.5, 2)
    renderer.setSize(canvas.clientWidth * scale, canvas.clientHeight * scale, false)
    if (camera) renderer.render(scene, camera)
  })
  observer.observe(canvas)
  return {
    render(view) {
      camera = view
      renderer.render(scene, camera)
    },
    dispose() {
      observer.disconnect()
      const resources = new Set()
      horse.children.forEach(mesh => { resources.add(mesh.geometry); resources.add(mesh.material) })
      resources.forEach(resource => resource.dispose())
      renderer.dispose()
    },
  }
}

export default function HorseScene({ angle, selected, locations, onToggle, onRotate }) {
  const canvas = useRef(null)
  const scene = useRef(null)
  const drag = useRef(null)
  const yaw = angle * Math.PI / 180
  const camera = useMemo(() => viewCamera(yaw), [yaw])
  const side = Math.cos(yaw) >= 0 ? 1 : -1
  useLayoutEffect(() => {
    scene.current = createScene(canvas.current)
    return () => { scene.current.dispose(); scene.current = null }
  }, [])
  useLayoutEffect(() => { scene.current?.render(camera) }, [camera])

  return <div className="injury-stage">
    <canvas ref={canvas} role="img" aria-label="Mô hình ngựa 3D"
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId)
        drag.current = { x: event.clientX, angle }
      }}
      onLostPointerCapture={() => { drag.current = null }}
      onPointerMove={event => {
        if (drag.current) onRotate(drag.current.angle + (event.clientX - drag.current.x) * .52)
      }} />
    {locations.map(name => {
      if (!Object.hasOwn(landmarks, name)) return null
      const [x, y, depth] = landmarks[name]
      const specific = name.includes(' bên ')
      if (specific && Math.sign(depth) !== side) return null
      const marked = selected.includes(name)
      if (!marked && (!onToggle || Math.abs(Math.cos(yaw)) < .55 || name === 'Chân trước' || name === 'Chân sau')) return null
      const z = specific ? depth : depth * side
      const offset = name === 'Móng' && side < 0 ? -.26 : 0
      const point = new Vector3(x + offset, y, z).add(center).project(camera)
      const style = { left: (50 + point.x * 50) + '%', top: (50 - point.y * 50) + '%' }
      const number = selected.indexOf(name) + 1
      return onToggle
        ? <button key={name} style={style} type="button" className="injury-pin" aria-label={name}
            title={name} aria-pressed={marked} onClick={() => onToggle(name)}>{number || '+'}</button>
        : <span key={name} className="injury-pin" style={style} title={name} data-marked>{number}</span>
    })}
  </div>
}

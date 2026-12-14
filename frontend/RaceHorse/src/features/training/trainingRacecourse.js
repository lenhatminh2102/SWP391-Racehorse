import {
  BoxGeometry, Color, CylinderGeometry, DirectionalLight, Fog, HemisphereLight, IcosahedronGeometry,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, Scene, Vector3, WebGLRenderer,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { buildHorse } from '../medical/horseModel.js'
import { addRider } from './trainingRider.js'

const radius = 20
const straight = 46
const halfLap = straight + Math.PI * radius

// Distance along two straights and two semicircles, with a lateral offset for rails.
function track(distance, offset = 0) {
  const d = distance % halfLap
  const sign = distance % (2 * halfLap) < halfLap ? 1 : -1
  const bend = Math.max(0, d - straight) / radius
  const r = radius + offset
  return {
    x: sign * (straight / 2 - Math.min(d, straight) - r * Math.sin(bend)),
    z: sign * r * Math.cos(bend),
    yaw: (sign < 0 ? Math.PI : 0) - bend,
  }
}

function landscape(scene) {
  // Batch static scenery by colour so the rails and trees cost few draw calls.
  const batches = new Map()
  function add(geometry, color, x, y, z, yaw = 0) {
    geometry.rotateY(yaw).translate(x, y, z)
    if (!batches.has(color)) batches.set(color, [])
    batches.get(color).push(geometry)
  }
  function box(color, x, y, z, w, h, depth, yaw) {
    add(new BoxGeometry(w, h, depth), color, x, y, z, yaw)
  }
  function lawn(offset, color, y) {
    const r = radius + offset
    box(color, 0, y - .1, 0, straight, .2, r * 2)
    for (const side of [-1, 1]) {
      const arc = new CylinderGeometry(r, r, .2, 64, 1, false, side < 0 ? Math.PI : 0, Math.PI)
      add(arc, color, side * straight / 2, y - .1, 0)
    }
  }
  box(0x94af68, 0, -.32, 0, 440, .4, 440)
  lawn(6, 0xc18a59, -.07)
  lawn(5.4, 0xe1ad76, -.05)
  lawn(3, 0xd9a16e, -.03)
  lawn(-3, 0xe1ad76, -.01)
  lawn(-5, 0x779951, 0)
  for (let x = -22; x < 23; x += 6) box(0x85a85b, x, .01, 0, 3, .02, 29.8)

  const white = 0xfff5dc
  for (const offset of [-5, 5.8]) {
    const step = 2 * halfLap / 88
    for (let i = 0; i < 88; i++) {
      const a = track(i * step, offset)
      const b = track((i + 1) * step, offset)
      box(white, a.x, .58, a.z, .14, 1.3, .14)
      const dx = a.x - b.x, dz = a.z - b.z
      for (const y of [.5, 1.12]) {
        box(white, (a.x + b.x)/2, y, (a.z + b.z)/2, Math.hypot(dx, dz) + .06, .12, .11, -Math.atan2(dz, dx))
      }
      if (i % 11 === 0) {
        box(white, a.x, 2, a.z, .16, 4, .16)
        box(0xa63622, a.x + .64, 3.54, a.z, 1.3, .8, .06)
      }
    }
  }
  for (let i = 0; i < 22; i++) {
    for (let j = 0; j < 2; j++) box((i+j)%2 ? white : 0x492d23, j*.5, 0, 15.25+i*.5, .5, .02, .5)
  }
  // Covered timber grandstand.
  for (let row = 0; row < 7; row++) {
    box(row % 2 ? 0x86442a : 0xb36237, 0, row*.36, -29-row, 38, .78+row*.72, 1.1)
  }
  for (let x = -18; x <= 18; x += 6) box(white, x, 4, -30, .28, 8, .28)
  box(0x41372e, 0, 8, -32, 41, .5, 10)
  box(0xd48b45, 0, 7.85, -27, 41, .55, .18)
  for (let i = 0; i < 84; i++) {
    const angle = i * Math.PI / 42
    const x = Math.cos(angle) * (56 + 6*Math.sin(i*7))
    const z = Math.sin(angle) * (42 + 5*Math.cos(i*3))
    const size = 2.7 + Math.sin(i*4)
    box(0x63412c, x, 2, z, .55, 4, .55)
    add(new IcosahedronGeometry(size, 0).scale(1, 1.55, 1), [0x405e39, 0x688447, 0x8b994b][i%3], x, 4.4, z)
    if (i%3 === 0) add(new IcosahedronGeometry(26, 1).scale(1, .6 + Math.sin(i)*.22, 1), 0x71968a, x*2, 0, z*2)
  }
  for (const [color, parts] of batches) {
    scene.add(new Mesh(mergeGeometries(parts), new MeshStandardMaterial({ color })))
    parts.forEach(part => part.dispose())
  }
}

export function createRacecourse(canvas) {
  const renderer = new WebGLRenderer({ canvas, antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
  const scene = new Scene()
  scene.background = new Color(0xcbe2e8)
  const trackFog = new Fog(0xffefd9, 35, 138)
  const sun = new DirectionalLight(0xffebc8, 2.25)
  sun.position.set(-24, 42, 21)
  scene.add(sun, new HemisphereLight(0xfffbef, 0xf6c799, 1.65))
  landscape(scene)
  const rig = { legs: [] }
  const horse = buildHorse(rig)
  const poseRider = addRider(horse)
  const shadow = new Mesh(new CylinderGeometry(1, 1, .01, 32), new MeshBasicMaterial({
    color: 0x472211, transparent: true, opacity: .27,
  }))
  shadow.scale.set(2.42, 1, .72)
  scene.add(horse, shadow)
  const camera = new PerspectiveCamera(32, 1, .1, 300)
  const eye = new Vector3()

  function render(metres, angle, orbit, zoom) {
    const phase = metres * 2 * Math.PI / 7.25
    const { x, z, yaw } = track(12 + metres)
    horse.position.set(x, .055 - .06*Math.cos(phase*2), z)
    horse.rotation.y = shadow.rotation.y = yaw
    shadow.position.set(x, .01, z)
    rig.tail.rotation.z = .85 + .14*Math.sin(phase)
    poseRider(phase)
    for (const { upper, lower, front, side } of rig.legs) {
      const stride = phase + side*.43 + (front ? 0 : Math.PI*.84)
      const fold = Math.max(0, -Math.cos(stride))
      lower.rotation.z = (front ? 1.23 : -.9) * fold
      upper.rotation.z = .61*Math.sin(stride) - lower.rotation.z*.53
    }
    if (angle === 'Trên cao') {
      scene.fog = null
      const distance = Math.max(92, 192 / camera.aspect)
      camera.position.set(distance*.6*Math.sin(orbit), distance*.8, distance*.6*Math.cos(orbit))
      camera.lookAt(0, 0, 0)
    } else {
      scene.fog = trackFog
      const azimuth = orbit + (angle === 'Phía sau' ? Math.PI/2 : -.18)
      const range = Math.max(10.5, 14 / camera.aspect)
      eye.set(range*Math.sin(azimuth), 4.1, range*Math.cos(azimuth)).applyQuaternion(horse.quaternion)
      camera.position.copy(eye).add(horse.position)
      camera.lookAt(x - .65*Math.cos(yaw), 1.96, z + .65*Math.sin(yaw))
    }
    if (camera.zoom !== zoom) {
      camera.zoom = zoom
      camera.updateProjectionMatrix()
    }
    renderer.render(scene, camera)
  }

  return {
    render,
    resize() {
      camera.aspect = canvas.clientWidth / canvas.clientHeight
      camera.updateProjectionMatrix()
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false)
    },
    dispose() {
      const resources = new Set()
      scene.traverse(object => {
        if (object.isMesh) resources.add(object.geometry).add(object.material)
      })
      resources.forEach(resource => resource.dispose())
      renderer.dispose()
    },
  }
}

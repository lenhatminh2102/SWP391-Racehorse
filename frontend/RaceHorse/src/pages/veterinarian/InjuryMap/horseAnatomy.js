export const horseCanvasSize = { width: 640, height: 340 }

export const injuryRegions = {
  head: { label: 'Đầu', position: [-2.48, 2.58, 0] },
  neck: { label: 'Cổ', position: [-1.74, 2.24, 0] },
  back: { label: 'Lưng', position: [0.12, 2.26, 0] },
  'left-front': { label: 'Chân trước trái', position: [-1.1, 0.86, 0.42], side: 'left' },
  'right-front': { label: 'Chân trước phải', position: [-1.1, 0.86, -0.42], side: 'right' },
  'left-hind': { label: 'Chân sau trái', position: [1.36, 0.94, 0.44], side: 'left' },
  'right-hind': { label: 'Chân sau phải', position: [1.36, 0.94, -0.44], side: 'right' },
}

const scale = 90
const elevation = 0.13

export function projectHorsePoint([x, y, z], yaw) {
  const horizontal = x * Math.cos(yaw) + z * Math.sin(yaw)
  const rotatedDepth = z * Math.cos(yaw) - x * Math.sin(yaw)
  return {
    x: horseCanvasSize.width / 2 + horizontal * scale,
    y: 302 - (y * Math.cos(elevation) - rotatedDepth * Math.sin(elevation)) * scale,
    depth: rotatedDepth * Math.cos(elevation) + y * Math.sin(elevation),
  }
}

function volume(center, radius, tilt = 0, material = 1) {
  return { center, radius, tilt, material }
}

function limb(start, end, thickness, material) {
  const center = start.map((coordinate, axis) => (coordinate + end[axis]) / 2)
  const length = Math.hypot(end[0] - start[0], end[1] - start[1])
  const tilt = Math.atan2(end[1] - start[1], end[0] - start[0])
  return volume(center, [length / 2 + thickness * 0.65, thickness, thickness], tilt, material)
}

const legs = [-0.34, 0.34].flatMap((z) => [
  [[-0.93, 1.78, z], [-1.15, 0.95, z], [-1.09, 0.24, z], [-1.2, 0.06, z]],
  [[1.16, 1.77, z], [1.02, 1.2, z], [1.54, 0.76, z], [1.38, 0.18, z], [1.27, 0.06, z]],
])

const muscles = [
  volume([0.02, 1.7, 0], [1.25, 0.52, 0.53]),
  volume([-0.77, 1.72, 0], [0.64, 0.59, 0.46], 0.1),
  volume([1.03, 1.73, 0], [0.64, 0.55, 0.5], -0.22),
  volume([-1.43, 2.05, 0], [0.84, 0.32, 0.33], -0.83),
  volume([-1.87, 2.35, 0], [0.59, 0.25, 0.23], -1.14),
  volume([-2.17, 2.58, 0], [0.44, 0.23, 0.23], 0.74),
  volume([-2.43, 2.39, 0], [0.43, 0.17, 0.17], 0.67),
  volume([-2.67, 2.24, 0], [0.21, 0.15, 0.17], 0.35, 0.81),
  volume([-1.55, 2.37, 0.06], [0.75, 0.125, 0.13], -0.98, 0.67),
  volume([1.65, 1.58, 0], [0.47, 0.16, 0.13], -0.87, 0.64),
  volume([1.88, 1.15, 0], [0.59, 0.115, 0.12], -1.36, 0.64),
  ...[-0.13, 0.13].flatMap((z) => [
    volume([-2.13, 2.89, z], [0.22, 0.075, 0.065], 1.29, 0.81),
    volume([-2.28, 2.62, z * 1.65], [0.048, 0.048, 0.023], 0, 0.38),
  ]),
  ...legs.flatMap((joints) => joints.slice(1).map((end, index) => {
    const widths = joints.length === 4 ? [0.15, 0.09, 0.11] : [0.22, 0.14, 0.09, 0.11]
    return limb(joints[index], end, widths[index], index === joints.length - 2 ? 0.64 : 0.94)
  })),
]

const ribs = [-1, 1].flatMap((side) =>
  Array.from({ length: 6 }, (_, index) => {
    const x = -0.63 + index * 0.25
    return [
      limb([x - 0.16, 2.02, side * 0.21], [x, 1.69, side * 0.43], 0.056, 0.93),
      limb([x, 1.69, side * 0.43], [x - 0.03, 1.31, side * 0.36], 0.052, 0.9),
    ]
  }),
).flat()

const skeleton = [
  volume([-2.22, 2.58, 0], [0.31, 0.21, 0.19], 0.58),
  volume([-2.47, 2.39, 0], [0.42, 0.13, 0.15], 0.68),
  volume([-1.61, 2.24, 0], [0.74, 0.115, 0.11], -0.65),
  volume([0.12, 2.02, 0], [1.23, 0.13, 0.13]),
  volume([-0.9, 1.88, 0], [0.3, 0.14, 0.35], 0.32, 0.88),
  volume([0, 1.28, 0], [0.79, 0.09, 0.13], 0, 0.88),
  volume([1.13, 1.8, 0], [0.46, 0.25, 0.32], -0.26),
  volume([1.66, 1.56, 0], [0.43, 0.068, 0.065], -0.87, 0.89),
  ...ribs,
  ...legs.flatMap((joints) => joints.flatMap((start, index) => {
    const end = joints[index + 1]
    const joint = volume(start, [0.09, 0.09, 0.085], 0, 0.88)
    return end ? [joint, limb(start, end, index === 0 ? 0.082 : 0.057, 1)] : [joint]
  })),
]

function mesh({ center, radius, tilt, material }) {
  const rows = 8
  const columns = 14

  function surface(latitude, longitude, normal = false) {
    const sphere = [Math.cos(latitude) * Math.cos(longitude), Math.sin(latitude), Math.cos(latitude) * Math.sin(longitude)]
    const [x, y, z] = sphere.map((coordinate, axis) => normal ? coordinate / radius[axis] : coordinate * radius[axis])
    return [
      x * Math.cos(tilt) - y * Math.sin(tilt),
      x * Math.sin(tilt) + y * Math.cos(tilt),
      z,
    ].map((coordinate, axis) => normal ? coordinate : coordinate + center[axis])
  }

  const faces = []
  for (let row = 0; row < rows; row += 1) {
    const bottom = Math.PI * (row / rows - 0.5)
    const top = Math.PI * ((row + 1) / rows - 0.5)
    for (let column = 0; column < columns; column += 1) {
      const start = 2 * Math.PI * column / columns
      const end = 2 * Math.PI * (column + 1) / columns
      const normal = surface((bottom + top) / 2, (start + end) / 2, true)
      const normalLength = Math.hypot(...normal)
      faces.push({
        corners: [surface(bottom, start), surface(top, start), surface(top, end), surface(bottom, end)],
        normal: normal.map((coordinate) => coordinate / normalLength),
        material,
      })
    }
  }
  return faces
}

const surfaces = { muscle: muscles.flatMap(mesh), skeleton: skeleton.flatMap(mesh) }

export function drawHorse(context, mode, yaw, color) {
  const { width, height } = horseCanvasSize
  context.clearRect(0, 0, width, height)
  const camera = [-Math.sin(yaw) * Math.cos(elevation), Math.sin(elevation), Math.cos(yaw) * Math.cos(elevation)]
  const visibleFaces = []

  for (const face of surfaces[mode]) {
    const [x, y, z] = face.normal
    if (x * camera[0] + y * camera[1] + z * camera[2] <= 0) continue
    const points = face.corners.map((point) => projectHorsePoint(point, yaw))
    const depth = points.reduce((sum, point) => sum + point.depth, 0) / points.length
    const light = Math.max(0, (-x + 2 * y + z) / Math.sqrt(6))
    visibleFaces.push({ points, depth, shade: (0.64 + 0.48 * light) * face.material })
  }

  visibleFaces.sort((first, second) => first.depth - second.depth)
  for (const { points, shade } of visibleFaces) {
    const channels = color.map((channel) => Math.min(255, Math.round(channel * shade)))
    context.fillStyle = `rgb(${channels.join(', ')})`
    context.strokeStyle = context.fillStyle
    context.lineWidth = 0.65
    context.beginPath()
    context.moveTo(points[0].x, points[0].y)
    for (const point of points.slice(1)) context.lineTo(point.x, point.y)
    context.closePath()
    context.fill()
    context.stroke()
  }
}

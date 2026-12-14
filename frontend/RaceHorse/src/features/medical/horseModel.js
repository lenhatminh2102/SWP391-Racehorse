import {
  BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, Group, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// A section runs from the outer contour to the inner contour in profile.
// The third component of the first point is the half-width across the horse.
function loft(rows, sides = 36) {
  const curve = points => new CatmullRomCurve3(points, false, 'catmullrom')
  const outer = curve(rows.map(([x,y,,,w]) => new Vector3(x,y,w)))
  const inner = curve(rows.map(([,,x,y,,z]) => new Vector3(x,y,z ?? 0)))
  const positions = [], colors = [], indices = []
  const steps = (rows.length - 1) * 4
  const shades = rows.map(row => new Color(row[6] ?? 0xffffff))
  for (let i = 0; i <= steps; i++) {
    const a = outer.getPoint(i / steps)
    const b = inner.getPoint(i / steps)
    const k = Math.min(Math.floor(i / 4), rows.length - 2)
    const shade = shades[k].clone().lerp(shades[k+1], i / 4 - k)
    for (let j = 0; j < sides; j++) {
      const angle = j / sides * 2 * Math.PI
      const f = .5 + .5 * Math.cos(angle)
      positions.push(b.x + (a.x-b.x)*f, b.y + (a.y-b.y)*f, b.z + Math.max(0,a.z)*Math.sin(angle))
      colors.push(shade.r, shade.g, shade.b)
      if (i === steps) continue
      const u = i*sides+j, v = i*sides+(j+1)%sides
      indices.push(u,v,u+sides, v,v+sides,u+sides)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(positions,3))
  geo.setAttribute('color',new Float32BufferAttribute(colors,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

// Match the coat and normals across the shoulder and haunch seams.
function blendJoint(limb, torso) {
  const a = limb.attributes
  const b = torso.attributes
  const point = new Vector3(), sample = new Vector3(), normal = new Vector3()
  const radius = .13
  for (let i = 0; i < a.position.count; i++) {
    point.fromBufferAttribute(a.position, i)
    if (point.y < 1.34 || Math.abs(point.z) < .22) continue
    let closest = -1, distance = radius * radius
    for (let j = 0; j < b.position.count; j++) {
      const dx = b.position.getX(j) - point.x
      if (dx * dx >= distance) continue
      const d = point.distanceToSquared(sample.fromBufferAttribute(b.position, j))
      if (d < distance) {
        closest = j
        distance = d
      }
    }
    if (closest < 0) continue
    const weight = .76 * (1 - distance / (radius * radius)) ** 2
    normal.fromBufferAttribute(a.normal, i).lerp(sample.fromBufferAttribute(b.normal, closest), weight).normalize()
    a.normal.setXYZ(i, normal.x, normal.y, normal.z)
    const shade = normal.fromBufferAttribute(a.color, i).lerp(sample.fromBufferAttribute(b.color, closest), weight)
    a.color.setXYZ(i, shade.x, shade.y, shade.z)
  }
}

export function buildHorse(rig) {
  const horse = new Group()
  const coat = 0x904325, copper = 0xa6522b, umber = 0x6a311f
  const black = 0x251917, ivory = 0xffebce, hoof = 0x423834
  const skin = new MeshStandardMaterial({ vertexColors: true, roughness: .53 })
  const hair = new MeshStandardMaterial({ vertexColors: true, roughness: .69 })
  const surfaces = [], locks = []
  const sphere = new SphereGeometry(1, 24, 16)
  const iris = new MeshStandardMaterial({ color: 0x170c08, roughness: .16 })
  const gleam = new MeshBasicMaterial({ color: 0xfff4de })
  const shadow = !rig && new MeshBasicMaterial({ color: 0x422218, transparent: true, opacity: .075, depthWrite: false })

  function joint(parts, material, x, y, parent = horse) {
    const mesh = new Mesh(mergeGeometries(parts), material)
    parts.forEach(part => part.dispose())
    mesh.geometry.translate(-x, -y, 0)
    mesh.position.set(x - parent.position.x, y - parent.position.y, 0)
    parent.add(mesh)
    return mesh
  }

  function oval(material, x,y,z, rx,ry,rz, angle = 0) {
    const mesh = new Mesh(sphere,material)
    mesh.position.set(x,y,z)
    mesh.scale.set(rx,ry,rz)
    mesh.rotation.z = angle
    horse.add(mesh)
  }
  // Vertical cross sections for limbs, hair and fine details.
  function taper(rows, z, color, strands = false) {
    const sections = rows.map(([x,y,r,w,tone = color,offset = 0]) => [x+r,y,x-r,y,w,z+offset,tone])
    const group = strands ? locks : surfaces
    const geometry = loft(sections, strands ? 10 : 24)
    group.push(geometry)
    return geometry
  }

  // Continuous silhouette from poll through withers, barrel, flank and croup.
  const torso = loft([
    [-2.04,3.32,-2.04,3.32,0,0,umber],
    [-1.87,3.34,-2.12,3.05,.17,0,umber],
    [-1.68,3.29,-1.97,2.87,.208,0,coat],
    [-1.47,3.15,-1.82,2.64,.239,0,copper],
    [-1.22,2.88,-1.67,2.42,.28,0,coat],
    [-1,2.68,-1.56,2.17,.334,0,coat],
    [-.84,2.605,-1.54,1.93,.399,0,copper],
    [-.68,2.58,-1.48,1.7,.437,0,coat],
    [-.52,2.515,-1.3,1.493,.475,0,coat],
    [-.34,2.47,-1.03,1.388,.476,0,coat],
    [-.07,2.437,-.69,1.362,.488,0,coat],
    [.24,2.434,-.26,1.305,.53,0,copper],
    [.53,2.48,.2,1.337,.485,0,coat],
    [.81,2.522,.59,1.463,.418,0,coat],
    [1.01,2.57,.87,1.494,.494,0,coat],
    [1.26,2.55,1.14,1.408,.525,0,copper],
    [1.49,2.461,1.416,1.46,.464,0,coat],
    [1.643,2.31,1.623,1.66,.352,0,coat],
    [1.734,2.087,1.718,1.86,.18,0,umber],
    [1.758,1.992,1.758,1.992,0,0,umber],
  ],48)
  surfaces.push(torso)

  // Lower jaw, cheekbone, bridge of the nose and soft muzzle.
  surfaces.push(loft([
    [-2.049,3.383,-2.049,3.383,0,0,umber],
    [-1.93,3.249,-2.25,3.34,.15,0,coat],
    [-1.867,3.047,-2.389,3.227,.214,0,coat],
    [-1.91,2.869,-2.47,3.084,.219,0,copper],
    [-2.03,2.779,-2.523,2.953,.186,0,coat],
    [-2.183,2.753,-2.614,2.818,.144,0,coat],
    [-2.34,2.622,-2.73,2.668,.131,0,umber],
    [-2.477,2.509,-2.793,2.581,.157,0,0x492922],
    [-2.512,2.423,-2.776,2.472,.143,0,0x342423],
    [-2.59,2.386,-2.71,2.403,.096,0,black],
    [-2.641,2.381,-2.641,2.381,0,0,black],
  ]))
  taper([[-2.323,3.273,0,0],[-2.375,3.216,.039,.062],[-2.464,3.085,.026,.038],
    [-2.517,2.952,.019,.028],[-2.61,2.818,.018,.032],[-2.73,2.666,.012,.029],[-2.751,2.64,0,0]],0,ivory)

  for (const side of [-1,1]) {
    taper([[-2.105,3.638,0,0],[-2.07,3.56,.044,.035],[-2.036,3.466,.072,.055],
      [-2.043,3.35,.061,.051],[-2.051,3.264,0,0]],side*.132,umber)
    taper([[-2.099,3.593,0,0],[-2.077,3.508,.029,.013],[-2.068,3.423,.037,.015],
      [-2.083,3.381,0,0]],side*.174,black)
    oval(iris,-2.343,3.104,side*.171,.054,.033,.022,.19)
    oval(gleam,-2.359,3.116,side*.191,.011,.009,.007)
    oval(iris,-2.703,2.55,side*.142,.058,.03,.014,.73)
    oval(iris,-2.598,2.465,side*.131,.087,.007,.012,.32)
    const shift = side*.13
    const z = side*.281
    const front = -1.135+shift
    const hind = 1.409+shift
    const shoulder = taper([[-.89,2.384,0,0],[-.987,2.107,.246,.188],[-1.125,1.821,.277,.22],
      [-1.12,1.548,.222,.167],[-1.125+shift*.37,1.353,.156,.121],[-1.132+shift*.76,1.186,.114,.091,umber],
      [front,1,.085,.078,black]],z,coat)
    const thigh = taper([[1.146,2.425,0,0],[1.165,2.217,.304,.192],[1.213,1.928,.399,.26,copper],
      [1.142,1.661,.395,.223],[1.061,1.435,.324,.159],[1.09+shift*.26,1.294,.227,.14],
      [(hind+1.082)/2,1.127,.203,.111,umber],[hind,.921,.097,.081,black]],z,coat)
    blendJoint(shoulder, torso)
    blendJoint(thigh, torso)
    if (rig) surfaces.splice(-2)
    for (const [x,h] of [[front,1.03],[hind,.949]]) {
      const sock = side === 1 && x > 0
      taper([[x,h,.086,.075],[x,h-.082,.099,.083],[x-.011,h-.17,.078,.071],
        [x-.03,.551,.061,.056],[x-.044,.413,.072,.06,sock ? ivory : black],
        [x-.052,.348,.094,.085,sock ? ivory : black],[x-.085,.278,.076,.07,sock ? ivory : black],
        [x-.137,.158,.097,.088,sock ? ivory : black]],z,black)
      taper([[x-.137,.186,0,0],[x-.139,.168,.104,.088],[x-.174,.052,.144,.109],
        [x-.181,.014,.146,.113],[x-.18,.009,0,0]],z,hoof)
      if (rig) {
        const upper = x < 0 ? joint([shoulder], skin, -1.05, 1.94) : joint([thigh], skin, 1.22, 1.99)
        const lower = joint(surfaces.splice(-2), skin, x, h-.02, upper)
        rig.legs.push({ upper, lower, side, front: x < 0 })
      } else {
        for (const r of [.162,.21,.27,.34]) oval(shadow,x-.18,.008,z,r,.009,r*.8)
      }
    }
  }
  // Staggered locks follow the crest and drape over the neck.
  const crest = new CatmullRomCurve3([
    [-2.08,3.35],[-1.855,3.362],[-1.63,3.289],[-1.418,3.13],
    [-1.211,2.91],[-.97,2.702],[-.67,2.56],
  ].map(([x,y]) => new Vector3(x,y,0)))
  const tones = [0x211818,0x33201a,0x47281d,0x281817,0x3a211b]
  for (let i=0; i<39; i++) {
    const t = i/39
    const {x,y} = crest.getPoint(t)
    const length = .14 + Math.sin(t*Math.PI)*(.22+.05*Math.sin(i*7))
    const spread = .138 + t*.238
    const tone = tones[i % tones.length]
    for (const side of [-1,1]) {
      const l = length * (side === 1 ? 1 : .68)
      taper([[x-.03,y+.04,0,0],[x,y+.012,.058,.073,tone,.035*side],
        [x+.064,y-.06,.076,.078,tone,spread*.38*side],
        [x+.115,y-l*.55,.049,.054,tone,spread*.733*side],
        [x+.147+.048*Math.sin(i),y-l,0,0,tone,spread*.94*side]],0,tone,true)
    }
  }
  for (let i=0;i<9;i++) {
    taper([[-2.041,3.4,0,0],[-2.17,3.368,.087,.039],
      [-2.29,3.305,.069,.028],[-2.384,3.183+.036*Math.sin(i),0,0]],(i-4)*.024,tones[i%5],true)
  }
  const tailStart = locks.length
  for (let i=0;i<26;i++) {
    const f = Math.sin(i*2.4), g = Math.cos(i*2.4)
    const tone = tones[i%5]
    taper([[1.414,2.432,0,0],[1.642,2.334,.117,.064],
      [1.803+f*.062,2.085,.098,.062,tone,g*.069],
      [1.858+f*.075,1.73,.091,.049,tone,g*.086],
      [1.901+f*.088,1.307,.094,.047,tone,g*.098],
      [2.056+f*.129,.872,.081,.04,tone,g*.095],
      [2.194+f*.151,.638+.105*g,.061,.033,tone,g*.129],
      [2.205+f*.173+.055*Math.sin(i),.382+.171*g+.095*f,0,0,tone,g*.128]],0,tone,true)
  }
  if (rig) rig.tail = joint(locks.splice(tailStart), hair, 1.55, 2.36)
  for (const [parts, material] of [[surfaces,skin],[locks,hair]]) {
    horse.add(new Mesh(mergeGeometries(parts),material))
    parts.forEach(part => part.dispose())
  }
  return horse
}

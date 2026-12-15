import {
  CatmullRomCurve3, Group, LatheGeometry, Mesh, MeshStandardMaterial,
  SphereGeometry, TubeGeometry, Vector2, Vector3,
} from 'three'

// The horse faces -X. Saddle and reins stay in horse space while the rider
// flexes at the knees and elbows, keeping hands and stirrups anchored.
export function addRider(horse) {
  const sphere = new SphereGeometry(1, 20, 14)
  const up = new Vector3(0, 1, 0)
  const axis = new Vector3()
  const material = (color, roughness = .65) => new MeshStandardMaterial({ color, roughness })
  const silk = material(0x105653)
  const gold = material(0xf5bd54)
  const white = material(0xfff5dc)
  const leather = material(0x341e18, .45)
  const black = material(0x181b23, .38)
  const skin = material(0xbc734c)
  const lens = material(0x293d4b, .16)

  function oval(parent, finish, x, y, z, width, height, depth, tilt = 0) {
    const part = new Mesh(sphere, finish)
    part.position.set(x, y, z)
    part.scale.set(width, height, depth)
    part.rotation.z = tilt
    parent.add(part)
    return part
  }

  function strap(points, thickness = .018, finish = leather) {
    const curve = new CatmullRomCurve3(points.map(p => new Vector3(...p)))
    horse.add(new Mesh(new TubeGeometry(curve, 24, thickness, 7), finish))
  }

  // A tapered, rounded segment fitted between two moving joints.
  function limb(finish, start, end, depth = 1) {
    const profile = [[0,-.11],[start*.75,-.065],[start,0],[start, .24],
      [end, .88],[end,1],[end*.65,1.07],[0,1.1]]
    const mesh = new Mesh(new LatheGeometry(profile.map(p => new Vector2(...p)), 16), finish)
    horse.add(mesh)
    return (a, b) => {
      mesh.position.copy(a)
      axis.subVectors(b, a)
      mesh.scale.set(1, axis.length(), depth)
      mesh.quaternion.setFromUnitVectors(up, axis.normalize())
    }
  }

  oval(horse, leather, .03,2.43,0, .62,.125,.43)
  oval(horse, leather, .49,2.5,0, .125,.115,.35, .5)
  const hips = oval(horse, white, 0,0,0, .24,.175,.308)
  const jacket = limb(silk, .176, .222, 1.52)
  const collar = limb(gold, .165, .155)
  const body = new Vector3(), shoulders = new Vector3(), neck = new Vector3()
  const head = new Group()
  horse.add(head)
  oval(head, skin, 0,0,0, .198,.234,.174)
  oval(head, skin, -.108,-.109,0, .113,.113,.137)
  oval(head, skin, -.193,-.056,0, .048,.046,.048)
  oval(head, black, .029,.014,0, .206,.205,.19)
  oval(head, silk, 0,.113,0, .247,.208,.225)
  oval(head, gold, 0,.113,0, .254,.215,.064)
  oval(head, black, -.195,.067,0, .175,.025,.207, .08)
  oval(head, gold, 0,.023,0, .229,.033,.204)
  oval(head, lens, -.137,.008,0, .105,.075,.179)

  const sides = [-1, 1].map(s => {
    const point = (x,y,z) => new Vector3(x,y,s*z)
    oval(head, leather, -.002,-.101,s*.15, .023,.132,.015, -.26)
    oval(head, skin, .01,-.051,s*.171, .041,.059,.024)
    // Saddlecloth, flap, girth and stirrup.
    oval(horse, gold, .135,2.185,s*.37, .62,.355,.137, -.05)
    oval(horse, silk, .135,2.22,s*.39, .568,.313,.14, -.05)
    oval(horse, leather, -.165,2.268,s*.415, .382,.281,.108, .4)
    strap([[-.39,2.28,s*.46],[-.4,1.91,s*.51],[-.4,1.48,s*.36],[-.4,1.297,0]], .055)
    strap([[0,2.4,s*.46],[-.16,2,s*.54],[-.225,1.62,s*.615]], .024)
    strap([[-.225,1.73,s*.6],[-.34,1.49,s*.664],[-.21,1.46,s*.674],[-.095,1.49,s*.664],[-.225,1.73,s*.6]], .015, gold)
    // Bridle, bit and reins.
    strap([[-1.974,3.365,0],[-2.033,3.175,s*.216],[-2.28,2.865,s*.228],[-2.586,2.55,s*.16]], .026)
    strap([[-2.696,2.706,0],[-2.56,2.638,s*.169],[-2.395,2.552,0]], .028)
    oval(horse, gold, -2.565,2.578,s*.178, .053,.056,.019)
    strap([[-2.565,2.578,s*.182],[-1.77,2.607,s*.31],[-1.27,2.72,s*.339],[-.997,2.905,s*.338]], .016)
    const hand = point(-.997,2.905,.338)
    oval(horse, black, hand.x,hand.y,hand.z, .116,.082,.071, -.25)
    const ankle = point(-.065,1.59,.607)
    oval(horse, black, -.166,1.561,s*.607, .217,.092,.097, -.12)
    oval(horse, black, -.159,1.49,s*.607, .223,.038,.101, -.12)
    const boot = limb(black,.112,.079)
    const thigh = limb(white,.164,.12)
    const sleeve = limb(silk,.115,.092)
    const forearm = limb(silk,.097,.072)
    const band = limb(gold,.103,.098)
    const hip = point(0,0,.196), knee = point(0,0,.55)
    const shoulder = point(0,0,.274), elbow = point(0,0,.394)
    const stripe = new Vector3(), stripeEnd = new Vector3()
    return lift => {
      hip.set(body.x,body.y,s*.196)
      knee.set(-.424 + lift*.42,2.132 + lift*.28,s*.55)
      thigh(hip,knee)
      boot(knee,ankle)
      shoulder.set(shoulders.x, shoulders.y, s*.274)
      elbow.set(-.435 + lift*.5,2.941 + lift*.72,s*.394)
      sleeve(shoulder,elbow)
      forearm(elbow,hand)
      band(stripe.lerpVectors(elbow,hand,.52), stripeEnd.lerpVectors(elbow,hand,.73))
    }
  })
  return phase => {
    const lift = .056*Math.cos(phase*2-.55) + .024*Math.sin(phase)
    body.set(.15 + .023*Math.sin(phase), 2.767 + lift, 0)
    shoulders.set(-.515 + lift*.38, 3.281 + lift*.63, 0)
    neck.set(-.684, 3.398 + lift*.54, 0)
    hips.position.copy(body)
    jacket(body, shoulders)
    collar(shoulders, neck)
    head.position.set(-.813, 3.507 + lift*.5, 0)
    head.rotation.z = .08 + lift*.42
    for (const pose of sides) pose(lift)
  }
}

export const stepMs = 500
export function clock(seconds) {
  return [Math.floor(seconds / 60), Math.floor(seconds % 60)].map(n => String(n).padStart(2, '0')).join(':')
}

// Visual pacing only. These curves never supply a medical reading or a training decision.
const paceKmh = { LIGHT: 18, MEDIUM: 31, HEAVY: 44 }

function effort(progress, exercise) {
  const warmup = Math.min(1, progress / .22)
  const cooldown = Math.min(1, (1 - progress) / .18)
  const intervals = exercise === 'SPEED' ? .22 * Math.sin(6 * Math.PI * progress)
    : exercise === 'TRIAL' ? .36 * progress : .04 * Math.sin(4 * Math.PI * progress)
  return .46 + warmup * cooldown * (.54 + intervals)
}

export function validSimulationTarget({ distanceM, intensity }) {
  return Object.hasOwn(paceKmh, intensity) && Number.isFinite(distanceM) && distanceM >= 200 && distanceM <= 5000
}

export function buildTimeline({ distanceM, intensity, exercise }) {
  const pace = paceKmh[intensity]
  if (!validSimulationTarget({ distanceM, intensity })) return []

  const steps = Math.ceil(distanceM * 3600 / (pace * stepMs))
  const curve = Array.from({ length: steps + 1 }, (_, i) => effort(i / steps, exercise))
  // Scale the area under the speed curve to the session's target in metres.
  const area = curve.reduce((sum, x) => sum + x, 0) - (curve[0] + curve[steps]) / 2
  const scale = distanceM * 3600 / (area * stepMs)
  let distance = 0
  let heart = 72
  return curve.map((value, i) => {
    const speed = value * scale
    if (i) {
      distance += (curve[i - 1] * scale + speed) * stepMs / 7200
      heart += (61 + 2.45 * speed - heart) * .075
    }
    const stage = i === steps ? 'Kết thúc mô phỏng' : i < steps * .22 ? 'Khởi động'
      : i < steps * .42 ? 'Tăng tốc' : i < steps * .82 ? 'Duy trì' : 'Giảm tốc'
    return { elapsedMs: i * stepMs, speed, heart, distance: i === steps ? distanceM : distance, stage }
  })
}

export function savedTimeline(points = []) {
  return points.flatMap(({ elapsedMs, payload }) => {
    if (!payload || ![elapsedMs, payload.speed, payload.heart, payload.distance].every(Number.isFinite)) return []
    return [{ elapsedMs, speed: payload.speed, heart: payload.heart, distance: payload.distance,
      stage: typeof payload.stage === 'string' ? payload.stage : 'Phát lại' }]
  })
}

import settings from './simulationSettings.json' with { type: 'json' }
import { defaultRules, exerciseLabels, readSessionVolume, sameTrainingId } from './trainingRules.js'

// Animation only. Keep raw measurements out of the simulation payload.
export function simulationProfile(session, fitness, rules = defaultRules) {
  if (!sameTrainingId(session.horseId, fitness?.horseId) || !validSimulationTarget(session, rules)) return null
  const { distanceM, intensity } = session
  const { curve, maxAdjustment } = settings
  const pace = settings.paceKmh[intensity]
  const weight = fitness.currentWeightKg
  const usesWeight = Number.isFinite(weight) && weight > 0
  const limit = value => Math.max(-maxAdjustment, Math.min(maxAdjustment, value))
  const load = usesWeight ? 1 + limit(settings.weightSensitivity * (weight / settings.referenceKg - 1)) : 1
  const condition = fitness.healthStatus === 'MONITORING' ? settings.monitoringFactor : 1
  const previous = fitness.recentSessions?.find(item => item.intensity === intensity
    && !sameTrainingId(item.sessionId, session.id) && Number.isFinite(item.heartRateBpm) && item.heartRateBpm > 0)
  const reference = curve.baseBpm + curve.bpmPerKmh * pace
  const effort = previous ? settings.historyShare * limit(previous.heartRateBpm / reference - 1) : 0
  return {
    ...curve, distanceM, intensity, exercise: readSessionVolume(session).exercise,
    paceKmh: pace * condition / load,
    bpmPerKmh: curve.bpmPerKmh * Math.sqrt(load / condition) * (1 + effort),
    usesWeight, usesHistory: Boolean(previous),
  }
}

export function clock(seconds) {
  return [Math.floor(seconds / 60), Math.floor(seconds % 60)].map(n => String(n).padStart(2, '0')).join(':')
}

// This curve only animates a per-run profile. Replays always read persisted samples.
function effort(progress, profile) {
  const warmup = Math.min(1, progress / profile.warmup)
  const cooldown = Math.min(1, (1 - progress) / profile.cooldown)
  const angle = 2 * Math.PI * progress
  const intervals = profile.exercise === 'SPEED' ? profile.speedWave * Math.sin(profile.speedCycles * angle)
    : profile.exercise === 'TRIAL' ? profile.trialWave * progress
      : profile.enduranceWave * Math.sin(profile.enduranceCycles * angle)
  return profile.startEffort + warmup * cooldown * (1 - profile.startEffort + intervals)
}

export function validSimulationTarget(session, rules = defaultRules) {
  const { distanceM, intensity } = session
  const { exercise } = readSessionVolume(session)
  return Object.hasOwn(settings.paceKmh, intensity) && Number.isFinite(distanceM)
    && distanceM >= rules.distanceM.min && distanceM <= rules.distanceM.max
    && rules.workoutTypes.includes(exercise) && Object.hasOwn(exerciseLabels, exercise)
}

export function completionProgress(run) {
  if (!run?.runId) {
    if (run?.hasData === false) return null
    throw new Error('Chưa xác định được lượt mô phỏng. Hãy tải lại.')
  }
  const last = run.points?.at(-1)
  if (!last && run.hasData === false) return { runId: run.runId, savedDistanceM: 0 }
  const distance = last?.payload?.distance
  if (!Number.isFinite(distance) || distance < 0 || last.elapsedMs !== run.lastSavedElapsedMs) {
    throw new Error('Chưa xác định được cự ly đã lưu. Hãy tải lại lượt mô phỏng.')
  }
  // A fraction short of the target still requires an early finish reason.
  return { runId: run.runId, savedDistanceM: Math.floor(distance) }
}

export function buildTimeline(profile) {
  // A saved profile keeps its original target if the configured bounds change.
  if (!profile || !Object.hasOwn(settings.paceKmh, profile.intensity)
      || !Number.isFinite(profile.distanceM) || profile.distanceM <= 0) return []
  const { distanceM, stepMs, paceKmh: pace, warmup, accelerationEnd, cooldown } = profile
  if (![pace, stepMs, profile.startBpm, profile.baseBpm, profile.bpmPerKmh, profile.heartResponse,
    profile.startEffort, profile.speedCycles, profile.enduranceCycles].every(n => Number.isFinite(n) && n > 0)
    || !Number.isSafeInteger(stepMs) || profile.heartResponse > 1 || profile.startEffort > 1
    || ![profile.speedWave, profile.trialWave, profile.enduranceWave].every(n => Number.isFinite(n) && n >= 0 && n < 1)
    || !(warmup > 0 && warmup < accelerationEnd && accelerationEnd < 1 - cooldown && cooldown > 0)) return []
  const steps = Math.ceil(distanceM * 3600 / (pace * stepMs))
  // Bound allocations even if a saved payload is malformed.
  if (steps < 1 || steps > 100000) return []
  const curve = Array.from({ length: steps + 1 }, (_, i) => effort(i / steps, profile))
  // Scale the area under the speed curve to the session's target in metres.
  const area = curve.reduce((sum, x) => sum + x, 0) - (curve[0] + curve[steps]) / 2
  const scale = distanceM * 3600 / (area * stepMs)
  let distance = 0
  let heart = profile.startBpm
  return curve.map((value, i) => {
    const speed = value * scale
    if (i) {
      distance += (curve[i - 1] * scale + speed) * stepMs / 7200
      heart += (profile.baseBpm + profile.bpmPerKmh * speed - heart) * profile.heartResponse
    }
    const stage = i === steps ? 'Kết thúc mô phỏng' : i < steps * warmup ? 'Khởi động'
      : i < steps * accelerationEnd ? 'Tăng tốc' : i < steps * (1 - cooldown) ? 'Duy trì' : 'Giảm tốc'
    return { elapsedMs: i * stepMs, speed, heart, distance: i === steps ? distanceM : distance, stage }
  })
}

// Use the last persisted point even when its payload is incomplete for 3D replay.
export function simulationMetrics(points) {
  const last = Array.isArray(points) && points.at(-1)
  if (!last) return {}
  const { distance, heart } = last.payload ?? last
  const seconds = Number.isFinite(last.elapsedMs) && last.elapsedMs >= 0 ? last.elapsedMs / 1000 : null
  const metres = Number.isFinite(distance) && distance >= 0 ? distance : null
  let peak = null
  for (const point of points) {
    const bpm = (point?.payload ?? point)?.heart
    if (Number.isFinite(bpm) && bpm > 0) peak = Math.max(peak ?? 0, bpm)
  }
  return {
    metres, seconds, peak,
    average: metres != null && seconds > 0 ? metres * 3.6 / seconds : null,
    finalHeart: Number.isFinite(heart) && heart > 0 ? heart : null,
  }
}

export function savedTimeline(points) {
  if (!Array.isArray(points)) return []
  return points.flatMap(point => {
    const { elapsedMs, payload } = point ?? {}
    if (!payload || ![elapsedMs, payload.speed, payload.heart, payload.distance].every(Number.isFinite)) return []
    return [{ elapsedMs, speed: payload.speed, heart: payload.heart, distance: payload.distance,
      stage: typeof payload.stage === 'string' ? payload.stage : 'Phát lại' }]
  })
}

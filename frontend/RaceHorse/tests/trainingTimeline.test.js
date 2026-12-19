import test from 'node:test'
import assert from 'node:assert/strict'
import { completionProgress, validSimulationTarget, buildTimeline, simulationProfile, clock, savedTimeline, simulationMetrics } from '../src/features/training/trainingTimeline.js'

test('saved replay and the completed recording use the same simulated time and measurements', () => {
  const points = [
    { elapsedMs: 0, payload: { speed: 4, distance: 0, heart: 72 } },
    { elapsedMs: 85000, payload: { speed: 42, distance: 800, heart: 149 } },
    { elapsedMs: 186000, payload: { speed: 12, distance: 1600, heart: 108 } },
  ]
  const metrics = simulationMetrics(points)
  assert.deepEqual(simulationMetrics(savedTimeline(points)), metrics)
  assert.equal(metrics.metres, 1600)
  assert.equal(clock(metrics.seconds), '03:06')
  assert.equal(metrics.average.toFixed(1), '31.0')
  assert.equal(metrics.peak, 149)
  assert.equal(metrics.finalHeart, 108)
})

test('incomplete simulation never substitutes an earlier final reading or divides by zero', () => {
  assert.deepEqual(simulationMetrics([]), {})
  assert.deepEqual(savedTimeline(null), [])
  assert.deepEqual(savedTimeline([null, { payload: null }]), [])
  assert.equal(simulationMetrics([{ elapsedMs: 0, payload: { distance: 0 } }]).average, null)
  assert.deepEqual(simulationMetrics([{ elapsedMs: 1000, payload: { heart: 140, distance: 12 } },
    { elapsedMs: 2000, payload: null }]),
  { seconds: 2, metres: null, average: null, peak: 140, finalHeart: null })
})

test('only the supplied run profile controls simulated pace, sampling and heart curve', () => {
  const profile = {
    intensity: 'LIGHT', distanceM: 1000, exercise: 'SPEED', stepMs: 250, paceKmh: 20,
    startBpm: 75, baseBpm: 65, bpmPerKmh: 2, heartResponse: 0.1, warmup: 0.2, cooldown: 0.2,
    accelerationEnd: 0.4, startEffort: 0.5, speedWave: 0.2, trialWave: 0.3, enduranceWave: 0.1,
    speedCycles: 4, enduranceCycles: 1,
  }
  const first = buildTimeline(profile)
  const second = buildTimeline({ ...profile, paceKmh: 25, bpmPerKmh: 3 })
  assert.equal(first[0].heart, profile.startBpm)
  assert.equal(first[1].elapsedMs, profile.stepMs)
  assert.equal(first.at(-1).elapsedMs, 180000)
  assert.equal(second.at(-1).elapsedMs, 144000)
  assert.notEqual(simulationMetrics(first).peak, simulationMetrics(second).peak)
  assert.equal(second.at(-1).distance, first.at(-1).distance)
  assert.deepEqual(buildTimeline(JSON.parse(JSON.stringify(profile))), first)
  assert.deepEqual(buildTimeline({ ...profile, paceKmh: 0 }), [])
  assert.deepEqual(buildTimeline({ distanceM: 1000, intensity: 'LIGHT' }), [])
})

test('fitness from the existing API affects a new run without changing saved samples', () => {
  const session = { id: 8, horseId: 4, distanceM: 700, intensity: 'LIGHT', volume: '[SPEED] intervals' }
  const fitness = { horseId: 4, currentWeightKg: 430, healthStatus: 'ELIGIBLE', recentSessions: [] }
  const first = simulationProfile(session, fitness)
  assert.equal(first.exercise, 'SPEED')
  assert.equal(simulationProfile(session, { horseId: 5 }), null)
  assert.equal(first.usesHistory, false)
  const history = [{ sessionId: 8, intensity: 'LIGHT', heartRateBpm: 210 },
    { sessionId: 2, intensity: 'HEAVY', heartRateBpm: 130 }]
  assert.deepEqual(simulationProfile(session, { ...fitness, recentSessions: history }), first)
  history.push({ sessionId: 3, intensity: 'LIGHT', heartRateBpm: 85 })
  const next = simulationProfile(session, { ...fitness, recentSessions: history })
  assert.equal(next.usesHistory, true)
  assert.notEqual(next.bpmPerKmh, first.bpmPerKmh)
  assert.notEqual(simulationProfile(session, { ...fitness, currentWeightKg: 520 }).paceKmh, first.paceKmh)
  assert.ok(simulationProfile(session, { ...fitness, healthStatus: 'MONITORING' }).paceKmh < first.paceKmh)
  const run = buildTimeline(first)
  const points = run.map(({elapsedMs, ...payload}, i) => ({elapsedMs, payload: i ? payload : {...payload, profile: first}}))
  const saved = JSON.parse(JSON.stringify(points))
  assert.deepEqual(buildTimeline(saved[0].payload.profile), run)
  assert.deepEqual(simulationMetrics(savedTimeline(saved)), simulationMetrics(run))
})
test('a new simulation requires a known type and uses API bounds, saved samples retain their distance', () => {
  const session = { intensity: 'LIGHT', distanceM: 600, workoutType: 'TRIAL' }
  assert.equal(validSimulationTarget(session), true)
  assert.equal(validSimulationTarget({ ...session, workoutType: null }), false)
  assert.equal(validSimulationTarget(session, { workoutTypes: ['TRIAL'], distanceM: { min: 700, max: 5000 } }), false)
  assert.equal(completionProgress({ hasData: false }), null)
  const run = { runId: 'r', points: [{ elapsedMs: 50, payload: { distance: 599.99 } }], lastSavedElapsedMs: 50 }
  assert.deepEqual(completionProgress(run), { runId: 'r', savedDistanceM: 599 })
  assert.throws(() => completionProgress({ ...run, lastSavedElapsedMs: 90 }), /cự ly/)
})

import { sameTrainingId } from './trainingRules.js'

// Default GET skips expired runs without points. Keep their ID until the first saved point.
const key = (userId, id) => `training.unsavedRun.v1.${userId}.${id}`

export function rememberRun(userId, id, runId) {
  if (userId == null || !runId) return
  try {
    localStorage.setItem(key(userId, id), runId)
  } catch { /* Storage may be disabled. Recording can still continue online. */ }
}

function readRun(userId, id) {
  try {
    return localStorage.getItem(key(userId, id))
  } catch { return null }
}

export function forgetRun(userId, id, runId) {
  // A late acknowledgement from another tab must not clear a newer run.
  if (!runId || readRun(userId, id) !== runId) return
  try {
    localStorage.removeItem(key(userId, id))
  } catch { /* The next load will validate the ID again. */ }
}

export async function loadSessionRun(getSimulation, options, userId, sessionStatus) {
  const { id, signal } = options
  const current = await getSimulation(options)
  if (signal?.aborted || userId == null) return current
  const pending = readRun(userId, id)
  if (!['PLANNED', 'IN_PROGRESS'].includes(sessionStatus)) {
    forgetRun(userId, id, pending)
    return current
  }
  if (current.status === 'ACTIVE') {
    if (sameTrainingId(current.writerUserId, userId) && current.hasData === false) {
      rememberRun(userId, id, current.runId)
    } else {
      forgetRun(userId, id, pending)
    }
    return current
  }
  if (!pending) return current

  try {
    const run = pending === current.runId ? current : await getSimulation({ ...options, runId: pending })
    if (signal?.aborted) return current
    if (run.runId === pending && sameTrainingId(run.sessionId, id) && sameTrainingId(run.writerUserId, userId)
        && run.status === 'EXPIRED' && run.hasData === false && run.points?.length === 0) return run
  } catch (error) {
    // A transient failure must not trigger auto-start while recovery is unresolved.
    if (![400, 404].includes(error.status)) throw error
  }
  forgetRun(userId, id, pending)
  return current
}

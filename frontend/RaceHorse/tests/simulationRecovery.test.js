import test, { beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { forgetRun, loadSessionRun, rememberRun } from '../src/features/training/simulationRecovery.js'

const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
beforeEach(() => {
  const data = new Map()
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  } })
})
afterEach(() => {
  if (original) Object.defineProperty(globalThis, 'localStorage', original)
  else delete globalThis.localStorage
})

const empty = { sessionId: 15, hasData: false, points: [] }
const expired = { ...empty, runId: 'A', writerUserId: 7, status: 'EXPIRED' }
const load = (get, user = 7, status = 'IN_PROGRESS', id = 15) => loadSessionRun(get, { id }, user, status)

test('reload recovers only the writer’s empty run even when default GET returns older points', async () => {
  const older = { ...expired, runId: 'old', hasData: true }
  const get = ({ runId }) => runId === 'A' ? expired : older
  rememberRun(7, 15, 'A')
  assert.equal(await load(get, 8), older)
  assert.equal(await load(get, 7, 'PLANNED', 16), older)
  assert.equal(await load(get), expired)
  forgetRun(7, 15, 'A')
  assert.equal(await load(get), older)
})

test('active run takes priority and late acknowledgements cannot erase a newer ID', async () => {
  rememberRun(7, 15, 'old')
  await load(() => ({ ...expired, status: 'ACTIVE' }))
  forgetRun(7, 15, 'old')
  const get = ({ runId }) => runId === 'A' ? expired : empty
  assert.equal(await load(get), expired)
  const other = { ...expired, runId: 'B', status: 'ACTIVE', writerUserId: 8 }
  assert.equal(await load(() => other), other)
  assert.equal(await load(get), empty)
})

test('rejects mismatched or closed runs and clears recovery when the session ends', async () => {
  for (const change of [{ writerUserId: 8 }, { sessionId: 16 }, { runId: 'B' }, { status: 'CLOSED' }]) {
    rememberRun(7, 15, 'A')
    assert.equal(await load(({ runId }) => runId ? { ...expired, ...change } : empty), empty)
  }
  rememberRun(7, 15, 'A')
  const get = ({ runId }) => runId ? expired : empty
  assert.equal(await load(get, 7, 'DONE'), empty)
  assert.equal(await load(get), empty)
})

test('retry after network failure keeps the ID, but 404 drops it', async () => {
  rememberRun(7, 15, 'A')
  const fail = status => ({ runId }) => {
    if (runId) throw Object.assign(new Error('failed'), { status })
    return empty
  }
  await assert.rejects(load(fail(503)), /failed/)
  const get = ({ runId }) => runId ? expired : empty
  assert.equal(await load(get), expired)
  assert.equal(await load(fail(404)), empty)
  assert.equal(await load(get), empty)
})

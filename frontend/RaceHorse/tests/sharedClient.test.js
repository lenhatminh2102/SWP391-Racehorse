import test from 'node:test'
import assert from 'node:assert/strict'
import { sharedClient, clearReads } from '../client-api/sharedClient.js'

test('dashboard reads expire, stay local to their session and clear on writes from another client', async t => {
  t.after(clearReads)
  let now = 1
  t.mock.method(Date, 'now', () => now)
  let calls = 0
  const dashboard = sharedClient(async () => ++calls, 'manager-dashboard', 10_000)
  const write = sharedClient(async () => null, 'apiClient')
  const read = (token = 'a') => dashboard('stalls', { token })
  assert.equal(await read(), 1)
  now += 9999
  assert.equal(await read(), 1)
  now++
  assert.equal(await read(), 2)
  assert.equal(await read('b'), 3)
  await write('/api/stalls/1/status', { method: 'PATCH' })
  assert.equal(await read('b'), 4)
})

test('a discarded effect never sends its GET; concurrent readers cancel independently', async () => {
  let calls = 0
  let finish
  const read = sharedClient((path, { signal }) => new Promise(resolve => {
    calls++
    finish = () => resolve(signal.aborted ? 'cancelled' : 'ok')
  }))
  const discarded = new AbortController()
  const ignored = read('/api/horses', { signal: discarded.signal })
  discarded.abort()
  await assert.rejects(ignored, { name: 'AbortError' })
  assert.equal(calls, 0)
  const first = new AbortController()
  const a = read('/api/horses', { signal: first.signal })
  const b = read('/api/horses')
  await Promise.resolve()
  first.abort()
  finish()
  await assert.rejects(a, { name: 'AbortError' })
  assert.equal(await b, 'ok')
  assert.equal(calls, 1)
})

test('reference data expires, respects sessions and refreshes after writes', async t => {
  clearReads()
  let calls = 0
  const read = sharedClient(async () => ({ number: ++calls }))
  const areas = (token = 'one') => read('/api/stable-areas', { token })
  t.mock.method(Date, 'now', () => 1000)
  const first = await areas()
  first.number = 99
  assert.equal((await areas()).number, 1)
  Date.now.mock.mockImplementation(() => 62000)
  assert.equal((await areas()).number, 2)
  assert.equal((await areas('two')).number, 3)
  await read('/api/stable-areas', { method: 'POST', token: 'two' })
  assert.equal((await areas('two')).number, 5)
  assert.notDeepEqual(await read('/api/horses'), await read('/api/horses'))
  clearReads()
})

test('a slow GET cannot repopulate cached data after a mutation', async () => {
  let finish
  const read = sharedClient(async (path, options) => {
    if (options.method) return 'saved'
    if (finish) return 'new'
    return new Promise(resolve => { finish = resolve })
  })
  const old = read('/api/packages')
  await Promise.resolve()
  await read('/api/packages/settings', { method: 'PUT' })
  finish('old')
  assert.equal(await old, 'old')
  assert.equal(await read('/api/packages'), 'new')
  clearReads()
})

test('last subscriber cancelling aborts the transport and permits a fresh retry', async () => {
  let transport
  const read = sharedClient(async (path, { signal }) => {
    if (transport) return 'retry'
    transport = signal
    return new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason)))
  })
  const controller = new AbortController()
  const result = read('/api/horses', { signal: controller.signal })
  await Promise.resolve()
  controller.abort()
  await assert.rejects(result, { name: 'AbortError' })
  assert.equal(transport.aborted, true)
  assert.equal(await read('/api/horses'), 'retry')
})

test('failed requests are not cached or shared between sessions', async () => {
  const read = sharedClient(async (path, { token }) => {
    if (token === 'invalid') throw new Error('denied')
    return token
  })
  const denied = read('/api/stable-areas', { token: 'invalid' })
  const allowed = read('/api/stable-areas', { token: 'manager' })
  await assert.rejects(denied, /denied/)
  assert.equal(await allowed, 'manager')
  clearReads()
})

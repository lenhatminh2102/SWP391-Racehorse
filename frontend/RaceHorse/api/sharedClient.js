// Only share plain JSON reads. Each caller retains its own cancellation signal.
const pending = new Map()
const cached = new Map()
const lifetimes = new Map([
  ['/api/staff-accounts/roles', 300_000],
  ['/api/stable-areas', 60_000],
  ['/api/training/rules', 60_000],
  ['/api/packages', 60_000],
])

export function clearReads() {
  cached.clear()
  // Existing readers still get their response, but it cannot refill the cache after a write.
  pending.clear()
}

export function sharedClient(send, namespace = '', defaultTtl = 0) {
  return async function apiRequest(path, options = {}) {
    const { token, signal, method = 'GET', ...extra } = options
    if (method !== 'GET') {
      const result = await send(path, options)
      clearReads()
      return result
    }
    if (Object.values(extra).some(value => value !== undefined)) return send(path, options)
    signal?.throwIfAborted()
    // StrictMode tears down its first effect synchronously. Skip that network trip.
    await Promise.resolve()
    signal?.throwIfAborted()
    const ttl = lifetimes.get(path) ?? defaultTtl
    const cacheKey = namespace + ':' + path
    const hit = ttl && cached.get(cacheKey)
    if (hit && hit.token === token && hit.until > Date.now()) return structuredClone(hit.data)

    const key = JSON.stringify([namespace, path, token])
    let read = pending.get(key)
    if (!read) {
      const controller = new AbortController()
      read = { controller, users: 0 }
      pending.set(key, read)
      read.promise = send(path, { ...options, signal: controller.signal }).then(data => {
        if (ttl && pending.get(key) === read) {
          cached.set(cacheKey, { token, until: Date.now() + ttl, data: structuredClone(data) })
        }
        return data
      }).finally(() => {
        if (pending.get(key) === read) pending.delete(key)
      })
    }

    read.users++
    const current = read
    return new Promise((resolve, reject) => {
      const abort = () => {
        reject(signal.reason)
        if (--current.users === 0) {
          if (pending.get(key) === current) pending.delete(key)
          current.controller.abort()
        }
      }
      signal?.addEventListener('abort', abort, { once: true })
      current.promise.then(resolve, reject).finally(() => signal?.removeEventListener('abort', abort))
    })
  }
}

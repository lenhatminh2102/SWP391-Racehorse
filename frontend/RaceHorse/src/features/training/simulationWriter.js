// A single queue per run. Only advance past points the server has acknowledged.
export function createPointWriter(samples, run, save) {
  let next = samples.findIndex(point => point.elapsedMs > (run.lastSavedElapsedMs ?? -1))
  if (next < 0) next = samples.length
  let requested = next - 1
  let pending

  async function drain() {
    while (next <= requested) {
      const points = samples.slice(next, Math.min(next + 500, requested + 1))
        .map(({ elapsedMs, ...payload }) => ({ elapsedMs, payload }))
      const result = await save({ runId: run.runId, points })
      if (result.runId !== run.runId || !(Number.isFinite(result.lastSavedElapsedMs)
          && result.lastSavedElapsedMs >= points.at(-1).elapsedMs)) {
        throw new Error('Máy chủ chưa xác nhận hết các mốc mô phỏng.')
      }
      next += points.length
    }
    return samples[next - 1]?.elapsedMs
  }

  return function flush(index) {
    requested = Math.max(requested, Math.min(index, samples.length - 1))
    pending ??= drain().finally(() => { pending = null })
    return pending
  }
}

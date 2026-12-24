import test from 'node:test'
import assert from 'node:assert/strict'
import { loadNewestIncidents } from '../src/features/medical/incidentList.js'
import { paginateVet } from '../src/utils/vetPagination.js'

test('newer reports precede urgent reports across API pages and retain the status filter', async () => {
  const older = Array.from({ length: 10 }, (_, id) => ({
    id, urgent: true, reportedAt: '2026-12-19T14:45:00',
  }))
  const reports = await loadNewestIncidents(async ({ page, search }) => {
    assert.equal(search, 'CLOSED')
    return { totalPages: 2, items: page === 0 ? older : [
      { id: 11, urgent: false, reportedAt: '2026-12-20T07:34:00' },
      { id: 12, urgent: false, reportedAt: '2026-12-19T20:34:00' },
    ] }
  }, { search: 'CLOSED' })
  assert.deepEqual(paginateVet(reports, 1, 10).items.slice(0, 3).map(row => row.id), [11, 12, 9])
  assert.deepEqual(paginateVet(reports, 2, 10).items.map(row => row.id), [1, 0])
})

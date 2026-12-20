import test from 'node:test'
import assert from 'node:assert/strict'
import { filterDutyNotices } from '../src/features/medical/incidentNotices.js'

test('only the designated duty vet sees a new incident, including urgent reports', async () => {
  const alerts = [1, 2, 3].map(id => ({ id, link: '/vet/incidents/' + id, title: 'Sự cố KHẨN' }))
  const lookup = async id => ({ dutyVetId: [null, 7, 8, null][id] })
  assert.deepEqual(await filterDutyNotices(alerts, '7', lookup), [alerts[0]])
  assert.deepEqual(await filterDutyNotices(alerts, 8, lookup), [alerts[1]])
  assert.deepEqual(await filterDutyNotices(alerts, 9, lookup), [])
  assert.deepEqual(await filterDutyNotices(alerts, null, lookup), [])
})

test('a responder keeps the accepted incident when the duty vet changes', async () => {
  const alerts = [{ link: '/vet/incidents/7' }]
  const lookup = async () => ({ handledById: 9, dutyVetId: 4, status: 'IN_PROGRESS' })
  assert.deepEqual(await filterDutyNotices(alerts, '9', lookup), alerts)
  assert.deepEqual(await filterDutyNotices(alerts, 4, lookup), [])
})

test('handover to the primary vet and unrelated notifications are preserved', async () => {
  const items = [
    { link: '/vet/incidents/9', title: 'Bàn giao theo dõi sau khám sự cố' },
    { link: '/vet/training-sessions/8' },
  ]
  assert.deepEqual(await filterDutyNotices(items, 7, () => assert.fail()), items)
})

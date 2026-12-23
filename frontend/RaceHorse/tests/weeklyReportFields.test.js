import assert from 'node:assert/strict'
import test from 'node:test'
import { reportLines, reportLocked, shiftWeek } from '../client-api/weeklyReportFields.js'

test('weekly report moves to the Monday of the week and by whole weeks', () => {
  assert.equal(shiftWeek('2026-12-16', 0), '2026-12-14')
  assert.equal(shiftWeek('2026-12-20', 0), '2026-12-14')
  assert.equal(shiftWeek('2026-12-14', -1), '2026-12-07')
  assert.equal(shiftWeek('2026-12-28', 1), '2027-01-04')
})

test('weekly report treats 403 as the Basic package lock', () => {
  assert.equal(reportLocked({ status: 403 }), true)
  assert.equal(reportLocked({ status: 500 }), false)
  assert.equal(reportLocked(undefined), false)
})

test('weekly report lists only lines with data', () => {
  const lines = reportLines({ sessionsDone: 2, lightDone: 1, mediumDone: 1, heavyDone: 0, sessionsPlanned: 0,
    sessionsCanceled: 1, sessionsMissed: 0, distanceDoneM: 2800, averageRating: 3, vitalsRecorded: 0,
    maxHeartRateBpm: null, maxTemperatureC: null, maxSpeedKmh: null, thresholdAlerts: 0, weightKg: 450 })
  assert.deepEqual(Object.fromEntries(lines), {
    'Buổi đã tập': '2 (1 Nhẹ, 1 Vừa)', 'Buổi hủy / vắng': '1 hủy · 0 vắng', 'Tổng cự ly dự kiến của các buổi đã tập': '2800 m',
    'Điểm trung bình': '3 / 5', 'Lần đo sinh hiệu': '0', 'Cảnh báo vượt ngưỡng': '0', 'Cân nặng': '450 kg',
  })
  assert.deepEqual(reportLines(null), [])
})

import assert from 'node:assert/strict'
import test from 'node:test'
import {
  approveRequest, canTakeMore, candidateLabel, coverageRequest, leaveRequest, periodLabel, returnRequest,
} from '../client-api/groomLeaveFields.js'
import { getMedicalNotificationPath, operationRole } from '../src/routes/workspaceRoutes.js'

const form = values => new Map(Object.entries(values))

test('leave request keeps an open end when the return date is unknown', () => {
  assert.deepEqual(leaveRequest(form({ startDate: '2026-12-16', endDate: '', reason: ' Ốm ' })),
    { startDate: '2026-12-16', endDate: null, reason: 'Ốm' })
  assert.throws(() => leaveRequest(form({ startDate: '2026-12-16', endDate: '2026-12-15', reason: 'x' })), /sau ngày bắt đầu/)
})

test('approval needs a substitute for every horse and an end date only for UNTIL_DATE', () => {
  const horses = [{ id: 1, name: 'Gió Bấc' }, { id: 2, name: 'Mây Trắng' }]
  assert.deepEqual(approveRequest(form({ mode: 'UNTIL_RETURN', endDate: '2026-12-20', 'sub-1': '7', 'sub-2': '8' }), horses), {
    mode: 'UNTIL_RETURN', endDate: null, note: null,
    assignments: [{ horseId: 1, substituteId: 7 }, { horseId: 2, substituteId: 8 }],
  })
  assert.throws(() => approveRequest(form({ mode: 'DAY', 'sub-1': '7' }), horses), /Mây Trắng/)
  assert.throws(() => approveRequest(form({ mode: 'UNTIL_DATE', 'sub-1': '7', 'sub-2': '8' }), horses), /ngày kết thúc/)
  assert.equal(approveRequest(form({ mode: 'UNTIL_DATE', endDate: '2026-12-20', 'sub-1': '7', 'sub-2': '8' }), horses).endDate,
    '2026-12-20')
})

test('direct coverage and return requests', () => {
  assert.deepEqual(coverageRequest(form({ horseId: '3', substituteId: '9', mode: 'DAY', endDate: '2026-12-20', reason: 'Ốm' })),
    { horseId: 3, substituteId: 9, mode: 'DAY', endDate: null, reason: 'Ốm' })
  assert.deepEqual(returnRequest(form({ returnDate: '2026-12-18' })), { returnDate: '2026-12-18' })
  assert.deepEqual(returnRequest(form({ returnDate: '' })), { returnDate: null })
})

test('period and candidate labels', () => {
  assert.equal(periodLabel('2026-12-16', null), 'Từ 16/12/2026 đến khi quay lại')
  assert.equal(periodLabel('2026-12-16', '2026-12-16'), 'Ngày 16/12/2026')
  assert.equal(periodLabel('2026-12-16', '2026-12-18'), '16/12/2026 – 18/12/2026')
  assert.equal(periodLabel('2026-12-16', '2026-12-15'), 'Đã hủy trước khi bắt đầu')
  assert.equal(candidateLabel({ groomName: 'An', total: 2, limit: 2 }), 'An · 2/2 ngựa · đã đủ ngựa')
  assert.equal(canTakeMore({ total: 1, limit: 2, active: true }), true)
  assert.equal(canTakeMore({ total: 1, limit: 2, onLeave: true }), false)
  assert.equal(canTakeMore({ total: 2, limit: 2 }), false)
})

test('groom leave page is open to managers and grooms, with notification links', () => {
  assert.equal(operationRole('/manager/groom-leaves'), 'CLUB_MANAGER')
  assert.equal(operationRole('/groom/groom-leaves'), 'GROOM')
  assert.equal(operationRole('/owner/groom-leaves'), null)
  assert.equal(getMedicalNotificationPath('/manager/groom-leaves', 'CLUB_MANAGER'), '/manager/groom-leaves')
  assert.equal(getMedicalNotificationPath('/groom/leaves', 'GROOM'), '/groom/groom-leaves')
  assert.equal(getMedicalNotificationPath('/groom/leaves', 'CLUB_MANAGER'), null)
})

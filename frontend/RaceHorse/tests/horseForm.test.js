import test from 'node:test'
import assert from 'node:assert/strict'
import { horseToForm, toDossierRequest, toSaveHorseRequest } from '../client-api/horseForm.js'
import { admissionAgeLabel, admissionBirthDateError, getOwnerToday, latestAdmissionBirthDate } from '../src/pages/horse-owner/horseDates.js'

const existingHorse = {
  id: 12, name: 'Sấm Sét', breed: 'THOROUGHBRED', birthDate: '2020-04-12', sex: 'MALE',
  color: 'Nâu', weightKg: 485, microchipId: '704000000000101', registrationNo: 'VN-2020-0101',
  sireId: 3, damId: 4, external: false, declaredMedicalHistory: 'Đã tiêm phòng',
}

test('the calendar includes the exact 18-month anniversary, even at the end of a short month', () => {
  for (const [today, lastEligible, tooYoung] of [
    ['2025-12-15', '2024-06-15', '2024-06-16'],
    ['2025-02-27', '2023-08-27', '2023-08-28'],
    ['2025-02-28', '2023-08-31', '2023-09-01'],
    ['2024-02-29', '2022-08-31', '2022-09-01'],
    ['2025-08-28', '2024-02-28', '2024-02-29'],
    ['2025-08-29', '2024-02-29', '2024-03-01'],
    ['2025-08-31', '2024-02-29', '2024-03-01'],
  ]) {
    assert.equal(latestAdmissionBirthDate(today), lastEligible)
    assert.equal(admissionBirthDateError(lastEligible, today), '')
    assert.equal(admissionAgeLabel(lastEligible, today), '18 tháng')
    assert.equal(admissionAgeLabel(tooYoung, today), '17 tháng')
    assert.match(admissionBirthDateError(tooYoung, today), /18 tháng/)
  }
})

test('manually entered underage dates cannot be saved or submitted', () => {
  const birthDate = getOwnerToday()
  const form = horseToForm({ ...existingHorse, birthDate })
  assert.throws(() => toSaveHorseRequest(form), /18 tháng/)
  assert.throws(() => toDossierRequest({ ...existingHorse, birthDate }), /18 tháng/)
  assert.match(admissionBirthDateError(null), /ngày sinh/)
  const limit = latestAdmissionBirthDate()
  assert.equal(toDossierRequest(toSaveHorseRequest({ ...form, dateOfBirth: limit })).birthDate, limit)
})

test('editing a name preserves the horse identifiers and both parents', () => {
  const request = toSaveHorseRequest({ ...horseToForm(existingHorse), name: '  Tên mới  ' })
  assert.equal(request.name, 'Tên mới')
  for (const field of ['microchipId', 'registrationNo', 'sireId', 'damId', 'breed', 'weightKg']) {
    assert.equal(request[field], existingHorse[field])
  }
  assert.equal(request.sex, existingHorse.sex)
  assert.equal(request.birthDate, existingHorse.birthDate)
})

test('an optional blank weight and pedigree are sent as null, not zero', () => {
  const request = toSaveHorseRequest({ ...horseToForm(), name: 'Ngựa mới', gender: 'FEMALE' })
  for (const field of ['weightKg', 'birthDate', 'breed', 'microchipId', 'registrationNo', 'sireId', 'damId']) {
    assert.equal(request[field], null)
  }
  assert.equal(request.external, false)
})

test('owners can explicitly clear optional identifiers and parents', () => {
  const request = toSaveHorseRequest({ ...horseToForm(existingHorse), microchipId: ' ', registrationNo: '', sireId: '', damId: '' })
  assert.equal(request.microchipId, null)
  assert.equal(request.registrationNo, null)
  assert.equal(request.sireId, null)
  assert.equal(request.damId, null)
})

test('microchip values preserve leading zeroes and require exactly 15 digits', () => {
  const form = horseToForm(existingHorse)
  assert.equal(toSaveHorseRequest({ ...form, microchipId: ' 001234567890123 ' }).microchipId, '001234567890123')
  for (const microchipId of ['123', '12345678901234x', '1234567890123456']) {
    assert.throws(() => toSaveHorseRequest({ ...form, microchipId }), /15 chữ số/)
  }
})

test('parent references must be distinct positive safe integers and cannot point to the child', () => {
  const form = horseToForm(existingHorse)
  assert.equal(toSaveHorseRequest({ ...form, sireId: '35' }).sireId, 35)
  for (const sireId of [0, -1, 1.5, 'unknown', '9007199254740993']) {
    assert.throws(() => toSaveHorseRequest({ ...form, sireId }), /số nguyên dương/)
  }
  assert.throws(() => toSaveHorseRequest({ ...form, sireId: existingHorse.id }), /chính mình/)
  assert.throws(() => toSaveHorseRequest({ ...form, sireId: 4 }), /khác nhau/)
})

test('a weight must be positive and respect the backend decimal precision', () => {
  const form = horseToForm(existingHorse)
  assert.equal(toSaveHorseRequest({ ...form, weight: '485.1' }).weightKg, 485.1)
  for (const weight of [0, -2, 'abc', Infinity, 10000, 485.12]) {
    assert.throws(() => toSaveHorseRequest({ ...form, weight }), /Cân nặng/)
  }
})

test('invalid names, sex and birth dates are rejected before sending an API request', () => {
  const form = horseToForm(existingHorse)
  assert.throws(() => toSaveHorseRequest({ ...form, name: ' ' }), /Tên ngựa/)
  assert.throws(() => toSaveHorseRequest({ ...form, gender: '' }), /giới tính/)
  for (const dateOfBirth of ['2999-01-01', '2023-02-30']) {
    assert.throws(() => toSaveHorseRequest({ ...form, dateOfBirth }), /Ngày sinh/)
  }
})

test('admission draft sends parent references using the dossier contract', () => {
  const request = toDossierRequest(toSaveHorseRequest(horseToForm(existingHorse)))
  assert.deepEqual(request, {
    name: existingHorse.name, birthDate: existingHorse.birthDate, sex: existingHorse.sex,
    color: existingHorse.color, microchipId: existingHorse.microchipId, registrationNo: existingHorse.registrationNo,
    breed: existingHorse.breed, declaredMedicalHistory: existingHorse.declaredMedicalHistory,
    sire: { horseId: 3 }, dam: { horseId: 4 },
  })
})

test('renaming an admission horse keeps the saved breed and medical history', () => {
  const form = { ...horseToForm(existingHorse), name: 'Tên mới' }
  const request = toDossierRequest(toSaveHorseRequest(form))
  assert.equal(request.name, 'Tên mới')
  assert.equal(request.breed, existingHorse.breed)
  assert.equal(request.declaredMedicalHistory, existingHorse.declaredMedicalHistory)
})

test('admission requires a date of birth while a horse profile can omit it', () => {
  const profile = toSaveHorseRequest({ name: 'Ngựa mới', gender: 'MALE' })
  assert.equal(profile.birthDate, null)
  assert.throws(() => toDossierRequest(profile), /ngày sinh/)
})

test('admission race history preserves untouched records and can clear all records explicitly', () => {
  const profile = toSaveHorseRequest(horseToForm(existingHorse))
  assert.equal(Object.hasOwn(toDossierRequest(profile), 'previousRaces'), false)
  assert.equal(Object.hasOwn(toDossierRequest(profile, null), 'previousRaces'), false)
  assert.deepEqual(toDossierRequest(profile, []).previousRaces, [])
})

test('admission converts race form fields to the backend contract', () => {
  const profile = toSaveHorseRequest(horseToForm(existingHorse))
  const previousRaces = [{ id: 3, raceName: '  Cúp Phú Thọ ', raceDate: '2024-05-01', racecourse: '  ', distanceM: '1600', finishPosition: '2', prizeAmount: '0' }]
  assert.deepEqual(toDossierRequest(profile, previousRaces).previousRaces, [{
    raceName: 'Cúp Phú Thọ', raceDate: '2024-05-01', racecourse: null,
    distanceM: 1600, finishPosition: 2, prizeAmount: 0,
  }])
})

test('admission rejects incomplete or invalid race entries before saving', () => {
  const profile = toSaveHorseRequest(horseToForm(existingHorse))
  const race = { raceName: 'Cúp Phú Thọ', raceDate: '2024-05-01' }
  for (const [invalid, message] of [
    [{ raceName: ' ' }, /Tên giải/],
    [{ raceDate: '2099-12-31' }, /Ngày đua/],
    [{ distanceM: '199' }, /Cự ly/],
    [{ finishPosition: '1.5' }, /Hạng về đích/],
    [{ prizeAmount: '-1' }, /Tiền thưởng/],
  ]) {
    assert.throws(() => toDossierRequest(profile, [{ ...race, ...invalid }]), message)
  }
})

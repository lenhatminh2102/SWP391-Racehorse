import test from 'node:test'
import assert from 'node:assert/strict'
import { settingsForm, validateSettings } from '../src/pages/club-manager/medicalSettings.js'
import { groomDay, vetWeek } from '../src/features/schedule/schedule.js'
import { trainingRestriction } from '../src/features/training/trainingRules.js'
import { getLoginDestination } from '../src/routes/workspaceRoutes.js'
import { nextVaccinationDate } from '../src/pages/veterinarian/PreventiveCare/careRules.js'

const settings = {
  vaccinationDays: null, dewormingDays: null, farrierDays: null,
  vaccinationRestDays: 0, vaccinationMonitoringDays: 0, reminderFirstDays: 7, reminderLastDays: 1,
}

test('Only Manager can return to medical settings after login', () => {
  const path = '/manager/settings/medical-care'
  assert.equal(getLoginDestination('CLUB_MANAGER', path), path)
  for (const role of ['GROOM','VETERINARIAN','HEAD_TRAINER']) assert.notEqual(getLoginDestination(role, path), path)
})

test('Null cycles and disabled periods survive editing one setting and clearing it', () => {
  const draft = settingsForm({...settings, id:8})
  assert.equal(draft.vaccinationDays, '')
  assert.equal(draft.vaccinationRestDays, '0')
  assert.equal(draft.vaccinationMonitoringDays, '0')
  const {body} = validateSettings({...draft, vaccinationDays:'180'})
  assert.deepEqual(body, {...settings, vaccinationDays:180})
  assert.deepEqual(validateSettings({...settingsForm(body), vaccinationDays:''}).body, settings)
  assert.equal(nextVaccinationDate('2026-12-01',body.vaccinationDays),'2027-05-31')
})

test('Missing API values cannot silently reset cycles or required values', () => {
  for (const key of Object.keys(settings)) assert.throws(() => settingsForm({...settings,[key]:undefined}))
  assert.throws(() => settingsForm({...settings,reminderFirstDays:'7'}))
  assert.throws(() => settingsForm({...settings,vaccinationRestDays:null}))
})

test('All seven fields enforce integer bounds and strict reminder order', () => {
  const draft = settingsForm(settings)
  for (const key of Object.keys(settings)) {
    for (const raw of ['-1','3.5','3,5','1e2','3651']) {
      const result = validateSettings({...draft,[key]:raw})
      assert.equal(result.body,null)
      assert.ok(result.errors[key])
    }
  }
  for (const key of ['vaccinationDays','dewormingDays','farrierDays','reminderFirstDays'])
    assert.ok(validateSettings({...draft,[key]:'0'}).errors[key])
  for (const key of ['vaccinationRestDays','vaccinationMonitoringDays','reminderFirstDays','reminderLastDays'])
    assert.ok(validateSettings({...draft,[key]:''}).errors[key])
  assert.equal(validateSettings({...draft,reminderLastDays:'7'}).body,null)
  assert.equal(validateSettings({...draft,reminderLastDays:'0'}).body.reminderLastDays,0)
  assert.equal(validateSettings({...draft,reminderFirstDays:'3650',reminderLastDays:'3649'}).body.reminderLastDays,3649)
  assert.ok(validateSettings({...draft,reminderLastDays:'3650'}).errors.reminderLastDays)
})

test('A three-day rest includes vaccination day and permits booking on day four', () => {
  const health = {lastVaccinationDate:'2026-12-18',restUntil:'2026-12-20'}
  assert.ok(trainingRestriction(health,'LIGHT','start','2026-12-18'))
  assert.ok(trainingRestriction(health,'LIGHT','complete','2026-12-20'))
  assert.equal(trainingRestriction(health,'LIGHT','create','2026-12-21'),'')
  assert.equal(trainingRestriction(health,'LIGHT','chooseDate','2026-12-19'),'')
})

const horse = {id:5, lastVaccinationDate:'2026-12-18', monitorUntil:'2026-12-20', vaccinationRestUntil:'2026-12-21'}
test('Rest blocks even light exercise through the last rest date', () => {
  for (const action of ['create','start','complete']) {
    assert.match(trainingRestriction(horse,'LIGHT',action,'2026-12-21'), /sau tiêm/)
    assert.equal(trainingRestriction(horse,'LIGHT',action,'2026-12-22'), '')
    assert.equal(trainingRestriction(horse,'LIGHT',action,'2026-12-17'), '')
  }
})

test('Groom sees two reminders without duplicating assigned observations', () => {
  const day = { date:'2026-12-19', horses:[horse], tasks:[{type:'OBSERVATION', horseId:5, time:'07:00:00', sourceId:4}] }
  const {tasks} = groomDay(day)
  assert.equal(tasks.length,2)
  assert.equal(tasks[0].postVaccineNotice,true)
  assert.equal(tasks[0].sourceId,4)
  assert.equal(tasks[1].time,'16:00')
  assert.equal(groomDay({...day,onLeave:true}).tasks.length,1)
  assert.equal(groomDay({...day,date:'2026-12-21'}).tasks.length,1)
})

test('Vet monitoring stays in the assigned care shift and is not a treatment checklist', () => {
  const slot = {date:'2026-12-19',shift:'MORNING', tasks:[{type:'PRIMARY_CARE',horseId:5}]}
  const data = {patients:[horse], dailyChecks:[], slots:[slot,{...slot,shift:'AFTERNOON',tasks:[]}]}
  const result = vetWeek(data,slot.date)
  assert.deepEqual(result.slots.flatMap(s => s.tasks.map(t => t.type)),['POST_VACCINATION'])
  assert.equal(result.checks.length,0)
})

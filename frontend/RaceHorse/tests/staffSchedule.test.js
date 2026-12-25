import test from 'node:test'
import assert from 'node:assert/strict'
import { projected, destination, groomGroups, scheduledMealState, splitDuty, vetWeek, vietnamToday, week } from '../src/features/schedule/schedule.js'
import { getLoginDestination, getMedicalSupportRole } from '../src/routes/workspaceRoutes.js'

test('groom timetable distinguishes real meals from projections and uses Vietnam deadlines', () => {
  const now = new Date('2026-12-19T23:00:00Z')
  const today = vietnamToday(now)
  const task = { type: 'FEEDING', sourceId: 7, status: 'PENDING', time: '06:00' }
  const state = (changes, day = today) => scheduledMealState({ ...task, ...changes }, day, today, now)
  assert.equal(state({}).tone, 'pending')
  assert.equal(state({ time: '05:59:59' }).tone, 'late')
  assert.equal(state({ time: null }, '2026-12-19').tone, 'late')
  assert.equal(state({ time: '05:00' }, '2026-12-21').tone, 'pending')
  assert.equal(state({ status: 'DONE', time: '05:00' }).tone, 'done')
  assert.equal(state({ status: 'PROJECTED' }), null)
  assert.equal(state({ sourceId: null }), null)
  assert.equal(state({ type: 'CLEANING' }), null)
})

test('Only Monday rounds and explicitly monitored patients appear', () => {
  const tasks = [{type:'ROUND'}, {type:'PRIMARY_CARE',horseId:1}, {type:'PRIMARY_CARE',horseId:2}]
  const result = vetWeek({
    patients:[{id:1}, {id:2, needsMonitoring:true}],
    slots:['2026-12-14','2026-12-15'].map(date => ({date,shift:'MORNING',tasks})),
  }, '2026-12-14')
  assert.deepEqual(result.slots.map(s => s.tasks.length), [1,0])
  assert.deepEqual(result.checks.map(c => c.horseId), [2,2])
})

test('Follow-up replaces open checks for that horse only, preserving history', () => {
  const date = '2026-12-17'
  const result = vetWeek({
    slots:[{date, tasks:[{type:'FOLLOW_UP', horse:{id:1}}]}],
    dailyChecks:[{horseId:1,status:'DONE',shift:'MORNING'}, {horseId:1,status:'DUE',shift:'AFTERNOON'},
      {horseId:2,status:'DUE'}, {horseId:3,followUpDate:'2026-12-24'}],
  }, date)
  assert.deepEqual(result.checks.map(c => c.horseId), [1,2])
  assert.equal(result.slots[0].tasks[0].type,'FOLLOW_UP')
})

test('Scheduled follow-ups keep monitoring in other shifts and exclude unassigned appointments', () => {
  const date = '2026-12-17'
  const task = {type:'FOLLOW_UP', horse:{id:1,name:'Sao'}, status:'PENDING'}
  const result = vetWeek({
    slots:[{date,shift:'AFTERNOON',tasks:[task, {...task,status:'CANCELLED'}]}],
    needsRescheduling:[{...task,horse:{id:2}}],
    dailyChecks:[{horseId:1,date,shift:'MORNING'}, {horseId:1,date,shift:'AFTERNOON'},
      {horseId:1,date:'2026-12-18',shift:'AFTERNOON'}, {horseId:2,date,shift:'AFTERNOON'}],
  }, date)
  assert.deepEqual(result.followUps, [{...task,date,shift:'AFTERNOON'}])
  assert.deepEqual(result.checks.map(c => [c.horseId,c.date,c.shift]),
    [[1,date,'MORNING'],[1,'2026-12-18','AFTERNOON'],[2,date,'AFTERNOON']])
})

test('Morning and afternoon are independent and monitoring ends with treatment', () => {
  const date = '2026-12-17'
  const result = vetWeek({
    dailyChecks:[{horseId:1,date,shift:'MORNING',status:'DONE'}, {horseId:1,date,shift:'AFTERNOON',status:'DUE'},
      {horseId:2,date,recovered:true}, {horseId:3,date,monitoringEndDate:'2026-12-16'}, {horseId:4,date,needsMonitoring:false}],
  }, date)
  assert.deepEqual(result.checks.map(c => c.status), ['DONE','DUE'])
})

test('Vietnam date and Monday week cross year boundaries', () => {
  assert.equal(vietnamToday(new Date('2026-12-31T17:01Z')), '2027-01-01')
  const days = week('2027-01-03')
  assert.equal(days[0], '2026-12-28')
  assert.equal(days[6], '2027-01-03')
})

test('Sunday preserves alerts and separates routine work', () => {
  const {schedule, displaced} = splitDuty([{date:'2026-12-20', tasks:[{type:'ALERT_DUTY'}, {type:'VACCINATION',sourceId:4}]}])
  assert.equal(schedule[0].tasks.length, 1)
  assert.equal(destination(displaced[0],true), '/medical/care?careId=4')
})

test('Groom keeps same-time, evening and untimed tasks', () => {
  const groups = groomGroups(['22:00',null,'07:30','07:30','18:00'].map(time => ({time})))
  assert.deepEqual(groups.map(g => g.length), [2,0,2,1])
  assert.equal(groups[2][0].time,'18:00')
})

test('Groom opens only current assigned pending care or real training', () => {
  const task = {type:'FEEDING',status:'PENDING',sourceId:5}
  const open = t => destination(t,false,'2026-12-17','2026-12-17')
  assert.equal(open(task),'/groom/daily?taskId=5')
  assert.equal(open({...task,status:'PROJECTED'}),undefined)
  assert.equal(open({...task,sourceId:null}),undefined)
  assert.equal(destination(task,false,'2026-12-18','2026-12-17'),undefined)
  assert.equal(open({...task,type:'TRAINING'}),'/groom/training?sessionId=5')
})

test('schedule routes respect role and login return path', () => {
  assert.equal(getMedicalSupportRole('/groom/schedule'),'GROOM')
  for (const path of ['/medical/schedule','/vet/schedule']) {
    assert.equal(getMedicalSupportRole(path),'VETERINARIAN')
    assert.equal(getLoginDestination('VETERINARIAN',path),path)
    assert.notEqual(getLoginDestination('GROOM',path),path)
  }
})

test('Groom opens today’s health sheet before a check ID exists', () => {
  const task = { type: 'OBSERVATION', horse: { id: 8 }, sourceId: null, status: 'PENDING' }
  const today = '2026-12-22'
  assert.equal(projected(task), false)
  assert.equal(destination(task, false, today, today), '/groom/horses?horseId=8')
  assert.equal(destination({ ...task, status: 'PROJECTED' }, false, today, today), undefined)
  assert.equal(destination({ ...task, status: 'DONE', sourceId: 11 }, false, today, today), '/groom/horses?horseId=8')
  assert.equal(destination(task, false, '2026-12-21', today), undefined)
})

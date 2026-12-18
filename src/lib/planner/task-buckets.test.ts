import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { type BucketTask, dayBuckets, isOverdue, upcomingGroups } from './task-buckets'

const TODAY = '2026-12-18'

let sequence = 0
function task(fields: Partial<BucketTask>): BucketTask {
  sequence += 1
  return {
    id: `t${sequence}`,
    doDate: null,
    dueDate: null,
    completedOn: null,
    position: 0,
    createdAt: new Date(2026, 11, 1, 0, sequence),
    ...fields,
  }
}

function ids(tasks: BucketTask[]) {
  return tasks.map(item => item.id)
}

describe('isOverdue', () => {
  it('"Fazer em" ou prazo no passado deixam a tarefa atrasada', () => {
    assert.equal(isOverdue(task({ doDate: '2026-12-17' }), TODAY), true)
    assert.equal(isOverdue(task({ doDate: '2026-12-20', dueDate: '2026-12-17' }), TODAY), true)
    assert.equal(isOverdue(task({ doDate: TODAY }), TODAY), false)
  })

  it('concluída nunca está atrasada', () => {
    assert.equal(isOverdue(task({ doDate: '2026-12-01', completedOn: '2026-12-02' }), TODAY), false)
  })
})

describe('dayBuckets', () => {
  const late = task({ id: 'late', doDate: '2026-12-15' })
  const lateDeadline = task({ id: 'late-deadline', dueDate: '2026-12-10' })
  const planned = task({ id: 'planned', doDate: TODAY, dueDate: '2027-06-30' })
  const due = task({ id: 'due', dueDate: TODAY })
  const doneToday = task({ id: 'done', doDate: '2026-12-10', completedOn: TODAY })
  const tomorrow = task({ id: 'tomorrow', doDate: '2026-12-19' })
  const all = [late, lateDeadline, planned, due, doneToday, tomorrow]

  it('em hoje separa atrasadas, do dia, que vencem e concluídas', () => {
    const buckets = dayBuckets(all, TODAY, TODAY)
    assert.deepEqual(ids(buckets.overdue), ['late-deadline', 'late'])
    assert.deepEqual(ids(buckets.planned), ['planned'])
    assert.deepEqual(ids(buckets.due), ['due'])
    assert.deepEqual(ids(buckets.done), ['done'])
  })

  it('em outro dia não mostra pendências antigas', () => {
    const buckets = dayBuckets(all, '2026-12-19', TODAY)
    assert.deepEqual(ids(buckets.overdue), [])
    assert.deepEqual(ids(buckets.planned), ['tomorrow'])
  })

  it('ordena pela posição', () => {
    const second = task({ id: 'second', doDate: TODAY, position: 2 })
    const first = task({ id: 'first', doDate: TODAY, position: 1 })
    assert.deepEqual(ids(dayBuckets([second, first], TODAY, TODAY).planned), ['first', 'second'])
  })
})

describe('upcomingGroups', () => {
  it('agrupa por dia, mês e ano e separa "Algum dia"', () => {
    const tasks = [
      task({ id: 'tomorrow', doDate: '2026-12-19' }),
      task({ id: 'week', dueDate: '2026-12-24' }),
      task({ id: 'february', doDate: '2027-02-10', dueDate: '2027-03-01' }),
      task({ id: 'far', dueDate: '2029-06-30' }),
      task({ id: 'someday' }),
      task({ id: 'today', doDate: TODAY }),
      task({ id: 'late', doDate: '2026-12-01', dueDate: '2027-01-10' }),
      task({ id: 'done', doDate: '2026-12-20', completedOn: TODAY }),
    ]

    const { groups, someday } = upcomingGroups(tasks, TODAY)
    assert.deepEqual(
      groups.map(group => [group.key, ids(group.tasks)]),
      [
        ['day:2026-12-19', ['tomorrow']],
        ['day:2026-12-24', ['week']],
        ['month:2027-02', ['february']],
        ['year:2029', ['far']],
      ],
    )
    assert.equal(groups[0].label, 'Amanhã')
    assert.deepEqual(ids(someday), ['someday'])
  })
})

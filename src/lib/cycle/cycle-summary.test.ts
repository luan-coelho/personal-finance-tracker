import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { describeHistory, summarizeCycle } from '@/lib/cycle/cycle-summary'
import { addDays, type CycleInput, type CycleObservationInput } from '@/lib/cycle/rules'

const START = '2026-11-01'

function obs(index: number, fields: Partial<Omit<CycleObservationInput, 'date'>> & { factors?: string[] } = {}) {
  return {
    date: addDays(START, index),
    bleeding: 'none' as const,
    sensation: 'dry' as const,
    appearance: 'nothing' as const,
    isChange: null,
    intercourse: false,
    ...fields,
  }
}

function cycle(fields: Partial<CycleInput> = {}): CycleInput {
  return { startDate: START, nextStartDate: null, peakDate: null, bipType: 'dry', intention: 'avoid', ...fields }
}

describe('summarizeCycle', () => {
  it('ciclo encerrado com Ápice: fases antes e depois', () => {
    const observations = [
      obs(0, { bleeding: 'heavy' }),
      ...Array.from({ length: 9 }, (_, i) => obs(i + 1)),
      obs(10, { sensation: 'slippery', appearance: 'stretchy' }),
      ...Array.from({ length: 13 }, (_, i) => obs(i + 11, i === 2 ? { factors: ['stress'] } : {})),
    ]
    const summary = summarizeCycle(
      cycle({ nextStartDate: addDays(START, 24), peakDate: addDays(START, 10) }),
      observations,
      '2026-12-17',
    )
    assert.equal(summary.length, 24)
    assert.equal(summary.isCurrent, false)
    assert.equal(summary.peakCycleDay, 11)
    assert.equal(summary.prePeakDays, 10)
    assert.equal(summary.postPeakDays, 13)
    assert.equal(summary.missingDays, 0)
    assert.equal(summary.daysWithFactors, 1)
  })

  it('ciclo em andamento não tem fase pós-Ápice fechada e conta dias sem anotação', () => {
    const summary = summarizeCycle(cycle(), [obs(0, { bleeding: 'heavy' }), obs(2)], addDays(START, 3))
    assert.equal(summary.length, 4)
    assert.equal(summary.isCurrent, true)
    assert.equal(summary.peakCycleDay, null)
    assert.equal(summary.postPeakDays, null)
    assert.equal(summary.missingDays, 2)
  })
})

describe('describeHistory', () => {
  it('usa só ciclos encerrados', () => {
    const base = { peakCycleDay: null, prePeakDays: null, postPeakDays: null, missingDays: 0, daysWithFactors: 0 }
    const stats = describeHistory([
      { ...base, length: 10, isCurrent: true },
      { ...base, length: 31, isCurrent: false },
      { ...base, length: 26, isCurrent: false },
    ])
    assert.deepEqual(stats, { closedCycles: 2, shortest: 26, longest: 31 })
  })

  it('sem ciclos encerrados', () => {
    assert.deepEqual(describeHistory([]), { closedCycles: 0, shortest: null, longest: null })
  })
})

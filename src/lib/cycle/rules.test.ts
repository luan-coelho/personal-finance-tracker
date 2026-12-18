import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  addDays,
  type CycleDayEvaluation,
  type CycleInput,
  type CycleObservationInput,
  diffDays,
  evaluateCycle,
  suggestIsChange,
} from './rules'

const START = '2026-11-01'

type Fields = Partial<Omit<CycleObservationInput, 'date'>>

const dry: Fields = {}
const notDryOpaque: Fields = { sensation: 'not_dry', appearance: 'opaque_sticky' }
const wetClear: Fields = { sensation: 'wet', appearance: 'clear_strands' }
const slippery: Fields = { sensation: 'slippery', appearance: 'stretchy' }
const heavy: Fields = { bleeding: 'heavy' }
const light: Fields = { bleeding: 'light' }

/** Dia `n` do ciclo (1 = START). */
function day(n: number) {
  return addDays(START, n - 1)
}

function observation(date: string, partial: Fields = {}): CycleObservationInput {
  return {
    date,
    bleeding: 'none',
    sensation: 'dry',
    appearance: 'nothing',
    isChange: null,
    intercourse: false,
    ...partial,
  }
}

/** Observações em dias seguidos a partir do dia 1; `null` deixa o dia sem anotação. */
function series(entries: (Fields | null)[]) {
  return entries.flatMap((entry, index) => (entry ? [observation(day(index + 1), entry)] : []))
}

function cycle(overrides: Partial<CycleInput> = {}): CycleInput {
  return { startDate: START, nextStartDate: null, peakDate: null, bipType: 'dry', intention: 'avoid', ...overrides }
}

function dayOf(days: CycleDayEvaluation[], n: number) {
  const found = days.find(item => item.cycleDay === n)
  assert.ok(found, `dia ${n} não avaliado`)
  return found
}

/** Menstruação de 4 dias (2 fortes, 2 leves) seguida de PBI seco. */
const menstruation = [heavy, heavy, light, light]

describe('date helpers', () => {
  it('adds days across months and years', () => {
    assert.equal(addDays('2026-12-31', 1), '2027-01-01')
    assert.equal(addDays('2026-03-01', -1), '2026-02-28')
    assert.equal(diffDays('2026-11-01', '2026-11-13'), 12)
  })
})

describe('suggestIsChange', () => {
  it('treats anything but dry and nothing seen as a change on a dry BIP', () => {
    assert.equal(suggestIsChange(observation(START), 'dry'), false)
    assert.equal(suggestIsChange(observation(START, notDryOpaque), 'dry'), true)
    assert.equal(suggestIsChange(observation(START, { appearance: 'opaque_sticky' }), 'dry'), true)
  })

  it('keeps the unchanging flow as the BIP and flags wet, slippery, clear mucus and bleeding', () => {
    assert.equal(suggestIsChange(observation(START, notDryOpaque), 'unchanging_flow'), false)
    assert.equal(suggestIsChange(observation(START, notDryOpaque), 'combined'), false)
    assert.equal(suggestIsChange(observation(START), 'combined'), false)
    assert.equal(suggestIsChange(observation(START, wetClear), 'unchanging_flow'), true)
    assert.equal(suggestIsChange(observation(START, slippery), 'combined'), true)
    assert.equal(suggestIsChange(observation(START, { bleeding: 'spotting' }), 'unchanging_flow'), true)
  })
})

describe('evaluateCycle: Regras dos Primeiros Dias', () => {
  it('Regra 1: avoids heavy menstrual bleeding and light bleeding of the period', () => {
    const result = evaluateCycle({ cycle: cycle(), observations: series([...menstruation, dry]), today: day(5) })

    assert.equal(result.menstruationEndDate, day(4))
    assert.equal(dayOf(result.days, 1).guidance, 'avoid_heavy_bleeding')
    assert.equal(dayOf(result.days, 1).stamp, 'bleeding')
    assert.equal(dayOf(result.days, 1).isAvailable, false)
    assert.equal(dayOf(result.days, 3).guidance, 'avoid_menstrual_bleeding')
    assert.equal(dayOf(result.days, 5).guidance, 'available_alternate_evening')
    assert.equal(dayOf(result.days, 5).stamp, 'dry')
    assert.equal(dayOf(result.days, 5).ruleLabel, 'Regra 2: disponível à noite')
  })

  it('Regra 2: alternate evenings; the day after intercourse gets a white stamp and is unavailable', () => {
    const observations = series([...menstruation, { intercourse: true }, dry, dry])
    const result = evaluateCycle({ cycle: cycle(), observations, today: day(7) })

    assert.equal(dayOf(result.days, 5).guidance, 'available_alternate_evening')
    assert.equal(dayOf(result.days, 6).guidance, 'unavailable_day_after_intercourse')
    assert.equal(dayOf(result.days, 6).stamp, 'fertile')
    assert.equal(dayOf(result.days, 6).isAvailable, false)
    assert.equal(dayOf(result.days, 7).guidance, 'available_alternate_evening')
  })

  it('Regra 3: avoids on a change, waits 3 BIP days and frees the evening of the 4th', () => {
    const observations = series([...menstruation, dry, notDryOpaque, dry, dry, dry, dry, dry])
    const result = evaluateCycle({ cycle: cycle(), observations, today: day(11) })

    const change = dayOf(result.days, 6)
    assert.equal(change.guidance, 'avoid_change')
    assert.equal(change.isChange, true)
    assert.equal(change.stamp, 'fertile')

    assert.deepEqual(
      [7, 8, 9].map(n => [dayOf(result.days, n).guidance, dayOf(result.days, n).countDay]),
      [
        ['waiting_after_change', 1],
        ['waiting_after_change', 2],
        ['waiting_after_change', 3],
      ],
    )
    assert.equal(dayOf(result.days, 8).ruleLabel, 'Regra 3: dia 2 de 3 de volta ao PBI')
    assert.equal(dayOf(result.days, 10).guidance, 'available_evening_4th_day')
    assert.equal(dayOf(result.days, 10).isAvailable, true)
    assert.equal(dayOf(result.days, 11).guidance, 'available_alternate_evening')
  })

  it('restarts the count when the change comes back during the 3 days', () => {
    const observations = series([...menstruation, wetClear, dry, dry, wetClear, dry, dry, dry, dry])
    const result = evaluateCycle({ cycle: cycle(), observations, today: day(12) })

    assert.equal(dayOf(result.days, 8).guidance, 'avoid_change')
    assert.equal(dayOf(result.days, 9).countDay, 1)
    assert.equal(dayOf(result.days, 11).countDay, 3)
    assert.equal(dayOf(result.days, 12).guidance, 'available_evening_4th_day')
  })

  it('treats spotting outside the period as a change and raises an alert', () => {
    const observations = series([...menstruation, dry, dry, { bleeding: 'spotting' }, dry])
    const result = evaluateCycle({ cycle: cycle(), observations, today: day(8) })

    assert.equal(dayOf(result.days, 7).guidance, 'avoid_change')
    assert.equal(dayOf(result.days, 7).stamp, 'bleeding')
    assert.equal(dayOf(result.days, 8).guidance, 'waiting_after_change')
    assert.deepEqual(
      result.alerts.find(alert => alert.type === 'bleeding_outside_menstruation'),
      { type: 'bleeding_outside_menstruation', dates: [day(7)] },
    )
  })

  it('never frees a day without an observation and counts it as a change before the Peak', () => {
    const observations = series([...menstruation, dry, null, dry, dry, dry, dry])
    const result = evaluateCycle({ cycle: cycle(), observations, today: day(10) })

    const missing = dayOf(result.days, 6)
    assert.equal(missing.guidance, 'no_observation')
    assert.equal(missing.stamp, 'missing')
    assert.equal(missing.isAvailable, false)
    assert.equal(dayOf(result.days, 7).guidance, 'waiting_after_change')
    assert.equal(dayOf(result.days, 10).guidance, 'available_evening_4th_day')
    assert.deepEqual(
      result.alerts.find(alert => alert.type === 'missing_observation'),
      { type: 'missing_observation', dates: [day(6)] },
    )
  })

  it('shows today as not yet observed without counting it as a missing day', () => {
    const result = evaluateCycle({ cycle: cycle(), observations: series([...menstruation, dry]), today: day(6) })

    assert.equal(dayOf(result.days, 6).guidance, 'no_observation')
    assert.equal(
      result.alerts.some(alert => alert.type === 'missing_observation'),
      false,
    )
  })

  it('respects her decision when she overrides the suggested change', () => {
    const observations = series([...menstruation, { ...notDryOpaque, isChange: false }])
    const result = evaluateCycle({ cycle: cycle(), observations, today: day(5) })

    assert.equal(dayOf(result.days, 5).guidance, 'available_alternate_evening')
    assert.equal(dayOf(result.days, 5).stamp, 'infertile_flow')
  })
})

describe('evaluateCycle: tipos de PBI', () => {
  it('unchanging flow: opaque flow is the BIP (yellow), clear mucus is a change', () => {
    const observations = series([...menstruation, notDryOpaque, notDryOpaque, wetClear])
    const result = evaluateCycle({ cycle: cycle({ bipType: 'unchanging_flow' }), observations, today: day(7) })

    assert.equal(dayOf(result.days, 5).guidance, 'available_alternate_evening')
    assert.equal(dayOf(result.days, 5).stamp, 'infertile_flow')
    assert.equal(dayOf(result.days, 7).guidance, 'avoid_change')
    assert.equal(dayOf(result.days, 7).stamp, 'fertile')
  })

  it('combined: dry days and unchanging flow are both the BIP', () => {
    const observations = series([...menstruation, dry, notDryOpaque])
    const result = evaluateCycle({ cycle: cycle({ bipType: 'combined' }), observations, today: day(6) })

    assert.equal(dayOf(result.days, 5).stamp, 'dry')
    assert.equal(dayOf(result.days, 5).guidance, 'available_alternate_evening')
    assert.equal(dayOf(result.days, 6).stamp, 'infertile_flow')
    assert.equal(dayOf(result.days, 6).guidance, 'available_alternate_evening')
  })
})

/** Ciclo com mudança no dia 9 e Ápice no dia 12, seco depois. */
const peakCycle = [
  ...menstruation,
  dry,
  dry,
  dry,
  dry,
  notDryOpaque,
  wetClear,
  slippery,
  slippery,
  notDryOpaque,
  dry,
  dry,
  dry,
  dry,
  dry,
  dry,
]

describe('evaluateCycle: Ápice', () => {
  it('suggests the probable Peak only after a recorded day without slippery sensation', () => {
    const untilSlippery = evaluateCycle({
      cycle: cycle(),
      observations: series(peakCycle.slice(0, 12)),
      today: day(12),
    })
    assert.equal(untilSlippery.probablePeakDate, null)

    const nextDay = evaluateCycle({ cycle: cycle(), observations: series(peakCycle.slice(0, 13)), today: day(13) })
    assert.equal(nextDay.probablePeakDate, day(12))
  })

  it('keeps the Early Day Rules while the Peak is not confirmed', () => {
    const result = evaluateCycle({ cycle: cycle(), observations: series(peakCycle), today: day(19) })

    assert.equal(result.effectivePeakDate, null)
    assert.equal(result.probablePeakDate, day(12))
    assert.equal(dayOf(result.days, 13).guidance, 'avoid_change')
    assert.equal(dayOf(result.days, 16).countDay, 3)
    assert.equal(dayOf(result.days, 17).guidance, 'available_evening_4th_day')
  })

  it('Regra do Ápice: counts days 1, 2 and 3 and frees any time from the 4th day', () => {
    const result = evaluateCycle({
      cycle: cycle({ peakDate: day(12) }),
      observations: series(peakCycle),
      today: day(19),
    })

    const peak = dayOf(result.days, 12)
    assert.equal(result.effectivePeakDate, day(12))
    assert.equal(peak.isPeak, true)
    assert.equal(peak.guidance, 'peak_day')
    assert.equal(peak.stamp, 'fertile')

    assert.deepEqual(
      [13, 14, 15].map(n => [dayOf(result.days, n).guidance, dayOf(result.days, n).daysAfterPeak]),
      [
        ['post_peak_count', 1],
        ['post_peak_count', 2],
        ['post_peak_count', 3],
      ],
    )
    assert.equal(dayOf(result.days, 14).ruleLabel, 'Regra do Ápice: dia 2 de 3')
    assert.equal(dayOf(result.days, 15).isAvailable, false)

    const fourth = dayOf(result.days, 16)
    assert.equal(fourth.guidance, 'available_any_time')
    assert.equal(fourth.isAvailable, true)
    assert.equal(fourth.daysAfterPeak, 4)
    assert.equal(dayOf(result.days, 19).guidance, 'available_any_time')
  })

  it('counts the days after the Peak by the calendar even without observations', () => {
    const observations = series([...peakCycle.slice(0, 12), null, null, null, dry])
    const result = evaluateCycle({ cycle: cycle({ peakDate: day(12) }), observations, today: day(16) })

    assert.equal(dayOf(result.days, 13).guidance, 'post_peak_count')
    assert.equal(dayOf(result.days, 13).stamp, 'missing')
    assert.equal(dayOf(result.days, 15).countDay, 3)
    assert.equal(dayOf(result.days, 16).guidance, 'available_any_time')
  })

  it('does not free a day without observation after the count', () => {
    const observations = series([...peakCycle.slice(0, 16), null, dry])
    const result = evaluateCycle({ cycle: cycle({ peakDate: day(12) }), observations, today: day(18) })

    assert.equal(dayOf(result.days, 17).guidance, 'no_observation')
    assert.equal(dayOf(result.days, 17).isAvailable, false)
    assert.equal(dayOf(result.days, 18).guidance, 'available_any_time')
  })

  it('drops the confirmed Peak when slippery sensation returns and goes back to the Early Day Rules', () => {
    const observations = series([...peakCycle.slice(0, 14), slippery, dry])
    const result = evaluateCycle({ cycle: cycle({ peakDate: day(12) }), observations, today: day(16) })

    assert.equal(result.effectivePeakDate, null)
    assert.deepEqual(
      result.alerts.find(alert => alert.type === 'slippery_after_peak'),
      { type: 'slippery_after_peak', date: day(15) },
    )
    assert.equal(dayOf(result.days, 15).guidance, 'avoid_change')
    assert.equal(dayOf(result.days, 16).guidance, 'waiting_after_change')
    assert.equal(result.probablePeakDate, day(15))
  })

  it('stamps flow after the count as yellow and suggests a new cycle on bleeding', () => {
    const observations = series([...peakCycle.slice(0, 16), notDryOpaque, heavy])
    const result = evaluateCycle({ cycle: cycle({ peakDate: day(12) }), observations, today: day(18) })

    assert.equal(dayOf(result.days, 17).stamp, 'infertile_flow')
    assert.equal(dayOf(result.days, 18).stamp, 'bleeding')
    assert.deepEqual(
      result.alerts.find(alert => alert.type === 'possible_new_cycle'),
      { type: 'possible_new_cycle', date: day(18) },
    )
  })
})

describe('evaluateCycle: ciclo longo, sem tabelinha', () => {
  it('handles several patches of mucus before a late Peak without assuming 28 days', () => {
    const longCycle: (Fields | null)[] = [
      ...menstruation,
      ...Array.from({ length: 8 }, () => dry),
      notDryOpaque,
      wetClear, // dia 14: mancha de muco (estresse)
      ...Array.from({ length: 6 }, () => dry),
      wetClear, // dia 21: outra mancha
      ...Array.from({ length: 10 }, () => dry),
      notDryOpaque,
      wetClear,
      slippery,
      slippery, // dia 35: Ápice
      dry,
      dry,
      dry,
      dry,
    ]
    const result = evaluateCycle({
      cycle: cycle({ peakDate: day(35) }),
      observations: series(longCycle),
      today: day(39),
    })

    assert.equal(dayOf(result.days, 14).guidance, 'avoid_change')
    assert.equal(dayOf(result.days, 18).guidance, 'available_evening_4th_day')
    assert.equal(dayOf(result.days, 21).guidance, 'avoid_change')
    assert.equal(dayOf(result.days, 25).guidance, 'available_evening_4th_day')
    assert.equal(dayOf(result.days, 28).guidance, 'available_alternate_evening')
    assert.equal(dayOf(result.days, 35).guidance, 'peak_day')
    assert.equal(dayOf(result.days, 38).guidance, 'post_peak_count')
    assert.equal(dayOf(result.days, 39).guidance, 'available_any_time')
  })

  it('never evaluates days after today: nothing is predicted', () => {
    const result = evaluateCycle({ cycle: cycle(), observations: series(peakCycle), today: day(6) })

    assert.equal(result.days.length, 6)
    assert.equal(result.days.at(-1)?.date, day(6))
  })

  it('stops the evaluation at the day before the next cycle', () => {
    const result = evaluateCycle({
      cycle: cycle({ nextStartDate: day(10) }),
      observations: series(peakCycle),
      today: day(30),
    })

    assert.equal(result.days.length, 9)
  })

  it('ignores observations from other cycles: the result depends only on this one', () => {
    const own = series([...menstruation, dry, notDryOpaque, dry])
    const previousCycle = Array.from({ length: 40 }, (_, index) =>
      observation(addDays(START, -(index + 1)), index % 3 === 0 ? slippery : dry),
    )

    const alone = evaluateCycle({ cycle: cycle(), observations: own, today: day(7) })
    const mixed = evaluateCycle({ cycle: cycle(), observations: [...previousCycle, ...own], today: day(7) })

    assert.deepEqual(mixed, alone)
  })
})

describe('evaluateCycle: intenção de buscar a gravidez', () => {
  it('highlights slippery days, the Peak and days 1 and 2 after it', () => {
    const result = evaluateCycle({
      cycle: cycle({ peakDate: day(12), intention: 'achieve' }),
      observations: series(peakCycle),
      today: day(16),
    })

    assert.equal(dayOf(result.days, 11).conceptionLikely, true)
    assert.equal(dayOf(result.days, 11).ruleLabel, 'Maior possibilidade de concepção')
    assert.equal(dayOf(result.days, 12).ruleLabel, 'Ápice: dia mais fértil')
    assert.equal(dayOf(result.days, 14).conceptionLikely, true)
    assert.equal(dayOf(result.days, 14).ruleLabel, 'Ainda fértil')
    assert.equal(dayOf(result.days, 15).conceptionLikely, false)
    assert.equal(dayOf(result.days, 15).ruleLabel, 'Fim da fase fértil')
    assert.equal(dayOf(result.days, 10).ruleLabel, 'Possivelmente fértil')
    assert.equal(dayOf(result.days, 5).ruleLabel, 'Pouca possibilidade de concepção')
  })
})

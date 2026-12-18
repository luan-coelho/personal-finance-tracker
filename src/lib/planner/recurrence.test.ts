import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import type { PlannerRecurrence } from './planner-meta'
import { advance, nextOccurrence, normalizeRecurrence } from './recurrence'

describe('normalizeRecurrence', () => {
  it('guarda o dia do mês da âncora no mensal', () => {
    assert.deepEqual(normalizeRecurrence({ freq: 'monthly', interval: 1 }, '2027-01-31'), {
      freq: 'monthly',
      interval: 1,
      monthDay: 31,
    })
  })

  it('usa o dia da semana da âncora quando o semanal não tem dias', () => {
    // 2026-12-16 é quarta-feira.
    assert.deepEqual(normalizeRecurrence({ freq: 'weekly', interval: 1, weekdays: [] }, '2026-12-16'), {
      freq: 'weekly',
      interval: 1,
      weekdays: [3],
    })
  })

  it('limpa dias inválidos, repetidos e intervalo menor que 1', () => {
    assert.deepEqual(normalizeRecurrence({ freq: 'weekly', interval: 0, weekdays: [5, 1, 1, 9] }, '2026-12-16'), {
      freq: 'weekly',
      interval: 1,
      weekdays: [1, 5],
    })
  })
})

describe('advance', () => {
  it('diário soma o intervalo', () => {
    assert.equal(advance('2026-12-30', { freq: 'daily', interval: 3 }), '2027-01-02')
  })

  it('semanal com vários dias pega o próximo da mesma semana', () => {
    const rule: PlannerRecurrence = { freq: 'weekly', interval: 1, weekdays: [1, 3, 5] }
    assert.equal(advance('2026-12-14', rule), '2026-12-16') // seg → qua
    assert.equal(advance('2026-12-18', rule), '2026-12-21') // sex → seg seguinte
  })

  it('semanal a cada 2 semanas pula a semana do meio', () => {
    const rule: PlannerRecurrence = { freq: 'weekly', interval: 2, weekdays: [1, 3] }
    assert.equal(advance('2026-12-14', rule), '2026-12-16') // mesma semana
    assert.equal(advance('2026-12-16', rule), '2026-12-28') // pula a semana de 21/12
  })

  it('mensal no dia 31 cai no último dia dos meses curtos sem escorregar', () => {
    const rule = normalizeRecurrence({ freq: 'monthly', interval: 1 }, '2027-01-31')
    const feb = advance('2027-01-31', rule)
    assert.equal(feb, '2027-02-28')
    assert.equal(advance(feb, rule), '2027-03-31')
  })

  it('mensal em ano bissexto', () => {
    const rule = normalizeRecurrence({ freq: 'monthly', interval: 1 }, '2028-01-30')
    assert.equal(advance('2028-01-30', rule), '2028-02-29')
  })

  it('anual de 29/02 vira 28/02 e volta a 29/02 no próximo bissexto', () => {
    const rule = normalizeRecurrence({ freq: 'yearly', interval: 1 }, '2028-02-29')
    const next = advance('2028-02-29', rule)
    assert.equal(next, '2029-02-28')
    assert.equal(advance('2031-02-28', rule), '2032-02-29')
  })

  it('anual a cada 2 anos', () => {
    const rule = normalizeRecurrence({ freq: 'yearly', interval: 2 }, '2026-06-10')
    assert.equal(advance('2026-06-10', rule), '2028-06-10')
  })
})

describe('nextOccurrence', () => {
  const weekly = normalizeRecurrence({ freq: 'weekly', interval: 1 }, '2026-12-14')

  it('anda "Fazer em" e prazo juntos, mantendo a distância', () => {
    assert.deepEqual(nextOccurrence({ doDate: '2026-12-14', dueDate: '2026-12-16' }, weekly, '2026-12-14'), {
      doDate: '2026-12-21',
      dueDate: '2026-12-23',
    })
  })

  it('tarefa só com prazo segue o prazo', () => {
    const monthly = normalizeRecurrence({ freq: 'monthly', interval: 1 }, '2026-12-31')
    assert.deepEqual(nextOccurrence({ doDate: null, dueDate: '2026-12-31' }, monthly, '2026-12-20'), {
      doDate: null,
      dueDate: '2027-01-31',
    })
  })

  it('concluir com atraso pula para a primeira data depois de hoje', () => {
    const daily = normalizeRecurrence({ freq: 'daily', interval: 1 }, '2026-12-01')
    assert.deepEqual(nextOccurrence({ doDate: '2026-12-01', dueDate: null }, daily, '2026-12-18'), {
      doDate: '2026-12-19',
      dueDate: null,
    })
  })

  it('concluir adiantado vai só um passo à frente', () => {
    assert.deepEqual(nextOccurrence({ doDate: '2026-12-28', dueDate: null }, weekly, '2026-12-18'), {
      doDate: '2027-01-04',
      dueDate: null,
    })
  })

  it('sem nenhuma data não há próxima', () => {
    assert.equal(nextOccurrence({ doDate: null, dueDate: null }, weekly, '2026-12-18'), null)
  })
})

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { weekdayLabels } from './planner-meta'
import {
  copyWeekday,
  describeWeekdays,
  formatMinute,
  formatRange,
  itemsForWeekday,
  nowMinute,
  parseMinute,
  type RoutineBlock,
  routineNow,
  splitWeekday,
} from './routine'

const WEEK = [1, 2, 3, 4]

function block(title: string, start: string, end: string | null = null, weekdays = WEEK): RoutineBlock {
  return {
    id: title,
    title,
    weekdays,
    startMinute: parseMinute(start) as number,
    endMinute: end ? parseMinute(end) : null,
  }
}

/** Uma segunda-feira de verdade, fora de ordem de propósito. */
const monday = [
  block('Escovar dentes', '06:30', '06:45'),
  block('Acordar', '06:30'),
  block('Oração', '06:45', '07:15'),
  block('Ir para a academia', '07:30'),
  block('Treinar', '07:45'),
  block('Sair da academia', '08:45', '09:00'),
  block('Trabalho', '12:00'),
  block('Saída do trabalho', '18:00'),
  block('Trabalhar mais', '19:30', '21:45'),
  block('Preparar para dormir', '22:00'),
  block('Dormir', '23:00', '06:30'),
]

function titles(items: RoutineBlock[]) {
  return items.map(item => item.title)
}

function at(time: string, weekday = 1, items = monday) {
  const { current, next } = routineNow(items, weekday, parseMinute(time) as number)
  return { current: titles(current), next: titles(next) }
}

describe('horários', () => {
  it('converte nos dois sentidos', () => {
    assert.equal(parseMinute('06:30'), 390)
    assert.equal(parseMinute('06:30:00'), 390)
    assert.equal(formatMinute(390), '06:30')
    assert.equal(formatMinute(0), '00:00')
    assert.equal(formatRange(monday[0]), '06:30 – 06:45')
    assert.equal(formatRange(monday[1]), '06:30')
  })

  it('recusa o que não é horário', () => {
    for (const value of ['', '24:00', '6:30', '12:60', 'abc']) assert.equal(parseMinute(value), null)
  })

  it('usa o fuso do Brasil', () => {
    assert.equal(nowMinute(new Date('2026-12-18T02:15:00Z')), 23 * 60 + 15)
    assert.equal(nowMinute(new Date('2026-12-18T03:00:00Z')), 0)
  })
})

describe('itemsForWeekday', () => {
  it('ordena por horário, com o item sem fim antes no empate', () => {
    assert.deepEqual(titles(itemsForWeekday(monday, 1)).slice(0, 3), ['Acordar', 'Escovar dentes', 'Oração'])
  })

  it('só traz o que vale no dia', () => {
    assert.deepEqual(itemsForWeekday(monday, 0), [])
  })
})

describe('routineNow', () => {
  it('mostra os dois itens que começam juntos', () => {
    assert.deepEqual(at('06:30').current, ['Acordar', 'Escovar dentes'])
  })

  it('item com fim termina no próprio horário', () => {
    assert.deepEqual(at('06:45').current, ['Oração'])
  })

  it('item sem fim vale até o próximo começar', () => {
    assert.deepEqual(at('17:59').current, ['Trabalho'])
    assert.deepEqual(at('18:00').current, ['Saída do trabalho'])
  })

  it('intervalo livre não tem atual, mas tem próximo', () => {
    assert.deepEqual(at('21:50'), { current: [], next: ['Preparar para dormir', 'Dormir'] })
  })

  it('o último item sem fim vale até a meia-noite', () => {
    const items = [block('Dormir', '22:30')]
    assert.deepEqual(at('23:59', 1, items).current, ['Dormir'])
    assert.deepEqual(at('00:10', 2, items).current, [])
  })

  it('item que vira a noite segue na madrugada do dia seguinte', () => {
    assert.deepEqual(at('23:30').current, ['Dormir'])
    assert.deepEqual(at('03:00', 2).current, ['Dormir'])
    // Quinta para sexta: a sexta não tem itens, mas a noite de quinta ainda vale.
    assert.deepEqual(at('03:00', 5), { current: ['Dormir'], next: [] })
    // Domingo não tem rotina, então a madrugada de segunda está livre.
    assert.deepEqual(at('03:00', 1).current, [])
    assert.deepEqual(at('06:30', 5).current, [])
  })

  it('vira de sábado para domingo', () => {
    assert.deepEqual(at('01:00', 0, [block('Dormir', '23:00', '07:00', [6])]).current, ['Dormir'])
  })
})

describe('copyWeekday', () => {
  it('deixa os dias de destino iguais ao de origem', () => {
    const items = [
      { id: 'a', weekdays: [1] },
      { id: 'b', weekdays: [1, 2] },
      { id: 'c', weekdays: [2, 5] },
      { id: 'd', weekdays: [3] },
      { id: 'e', weekdays: [6] },
    ]
    assert.deepEqual(copyWeekday(items, 1, [2, 3]), {
      updates: [
        { id: 'a', weekdays: [1, 2, 3] },
        { id: 'b', weekdays: [1, 2, 3] },
        { id: 'c', weekdays: [5] },
      ],
      deletedIds: ['d'],
    })
  })

  it('ignora o próprio dia entre os destinos', () => {
    assert.deepEqual(copyWeekday([{ id: 'a', weekdays: [1] }], 1, [1]), { updates: [], deletedIds: [] })
  })
})

describe('dias da semana', () => {
  it('separa um dia sem mexer nos outros', () => {
    assert.deepEqual(splitWeekday([1, 2, 3, 4], 3), [1, 2, 4])
    assert.deepEqual(splitWeekday([3], 3), [])
  })

  it('descreve os dias', () => {
    assert.equal(describeWeekdays([4, 1, 2, 3], weekdayLabels), 'seg a qui')
    assert.equal(describeWeekdays([1, 3, 5], weekdayLabels), 'seg, qua, sex')
    assert.equal(describeWeekdays([0, 6], weekdayLabels), 'dom, sáb')
    assert.equal(describeWeekdays([0, 1, 2, 3, 4, 5, 6], weekdayLabels), 'Todos os dias')
  })
})

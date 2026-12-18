import type { CycleObservation } from '@/app/db/schemas/cycle-observation-schema'
import type { CycleWithBounds } from '@/app/db/schemas/cycle-schema'

import type { Appearance, BipType, BleedingLevel, DayFactor, Sensation } from '@/lib/cycle/cycle-meta'
import { addDays } from '@/lib/cycle/rules'

/**
 * Ciclos fictícios para a vitrine `/dev/cycle` (só desenvolvimento). Determinísticos: o "hoje" é
 * fixo e não depende da data real.
 */

export type CycleFixtureVariant = 'regular' | 'peak-suggested' | 'long-stress' | 'slippery-after-peak' | 'flow-bip'

export const FIXTURE_TODAY = '2026-12-17'

interface DayInput {
  bleeding?: BleedingLevel
  sensation?: Sensation
  appearance?: Appearance
  intercourse?: boolean
  factors?: DayFactor[]
  description?: string
  isChange?: boolean | null
}

const dry: DayInput = {}
const flow: DayInput = { sensation: 'not_dry', appearance: 'opaque_sticky' }
const wet: DayInput = { sensation: 'wet', appearance: 'clear_strands' }
const slippery: DayInput = {
  sensation: 'slippery',
  appearance: 'stretchy',
  description: 'Escorregadia, como clara de ovo',
}
const menstruation: DayInput[] = [
  { bleeding: 'heavy' },
  { bleeding: 'heavy' },
  { bleeding: 'moderate' },
  { bleeding: 'light' },
]

interface Scenario {
  bipType: BipType
  days: (DayInput | null)[]
  /** Dia do ciclo (1 = início) confirmado como Ápice. */
  peakDay?: number
}

const scenarios: Record<CycleFixtureVariant, Scenario> = {
  regular: {
    bipType: 'dry',
    peakDay: 13,
    days: [
      ...menstruation,
      dry,
      { intercourse: true },
      dry,
      dry,
      dry,
      flow,
      wet,
      slippery,
      slippery,
      flow,
      dry,
      dry,
      dry,
      { intercourse: true },
      dry,
    ],
  },
  'peak-suggested': {
    bipType: 'dry',
    days: [...menstruation, dry, dry, dry, flow, wet, slippery, slippery, flow],
  },
  'long-stress': {
    bipType: 'dry',
    days: [
      ...menstruation,
      ...Array.from({ length: 6 }, () => dry),
      { ...wet, factors: ['stress', 'poor_sleep'] },
      { ...flow, factors: ['stress'] },
      dry,
      dry,
      dry,
      dry,
      { ...dry, factors: ['travel'] },
      null,
      dry,
      { ...wet, factors: ['illness'] },
      dry,
      dry,
      dry,
      dry,
      flow,
      wet,
      slippery,
    ],
  },
  'slippery-after-peak': {
    bipType: 'dry',
    peakDay: 12,
    days: [...menstruation, dry, dry, dry, dry, flow, wet, slippery, slippery, flow, dry, slippery, wet],
  },
  'flow-bip': {
    bipType: 'unchanging_flow',
    days: [
      ...menstruation,
      flow,
      flow,
      { ...flow, intercourse: true },
      flow,
      flow,
      wet,
      { bleeding: 'spotting' },
      flow,
    ],
  },
}

export function buildCycleFixture(variant: CycleFixtureVariant) {
  const scenario = scenarios[variant]
  const startDate = addDays(FIXTURE_TODAY, -(scenario.days.length - 1))

  const cycle: CycleWithBounds = {
    id: `cycle-${variant}`,
    chartId: 'chart-demo',
    startDate,
    peakDate: scenario.peakDay ? addDays(startDate, scenario.peakDay - 1) : null,
    bipType: scenario.bipType,
    bipDescription: scenario.bipType === 'dry' ? 'Seca, nada sentido e nada visto' : 'Fluxo opaco, sempre igual',
    intention: 'avoid',
    notes: null,
    createdAt: new Date('2026-11-01T12:00:00Z'),
    updatedAt: null,
    nextStartDate: null,
  }

  const observations: CycleObservation[] = scenario.days.flatMap((day, index) => {
    if (!day) return []
    const date = addDays(startDate, index)
    return [
      {
        id: `obs-${variant}-${date}`,
        chartId: 'chart-demo',
        date,
        bleeding: day.bleeding ?? 'none',
        sensation: day.sensation ?? 'dry',
        appearance: day.appearance ?? 'nothing',
        description: day.description ?? null,
        isChange: day.isChange ?? null,
        intercourse: day.intercourse ?? false,
        factors: day.factors ?? [],
        notes: null,
        createdBy: null,
        updatedBy: null,
        createdAt: new Date('2026-11-01T12:00:00Z'),
        updatedAt: null,
      },
    ]
  })

  return { cycle, observations }
}

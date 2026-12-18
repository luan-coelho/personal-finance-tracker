import type { Appearance, BipType, BleedingLevel, CycleIntention, Sensation, Stamp } from '@/lib/cycle/cycle-meta'

/**
 * Motor de regras do Método de Ovulação Billings (MOB).
 *
 * Princípio central: nada aqui é previsão por calendário. A situação de cada dia sai só das
 * observações já anotadas no ciclo atual e do Ápice que ela confirmou. Nenhuma duração ou média de
 * ciclos anteriores entra no cálculo, e dias futuros não são avaliados.
 *
 * Regras (CENPLAFAM / WOOMB): 3 Regras dos Primeiros Dias + Regra do Ápice.
 * - Regra 1: evitar relações nos dias de forte sangramento da menstruação.
 * - Regra 2: nos dias de Padrão Básico de Infertilidade (PBI), noites alternadas disponíveis.
 * - Regra 3: evitar em qualquer dia de fluxo ou sangramento que interrompa o PBI; depois de 3 dias
 *   de volta ao PBI, a relação fica disponível na noite do 4º dia (e volta a valer a Regra 2).
 * - Regra do Ápice: evitar nos dias 1, 2 e 3 após o Ápice; desde o início do 4º dia, disponível a
 *   qualquer hora até a próxima menstruação.
 *
 * O resultado é uma sugestão para ela e o marido; a interpretação final é deles com a instrutora.
 */

/** Datas sempre no formato `YYYY-MM-DD`, já no fuso do Brasil. */
export type IsoDate = string

export interface CycleObservationInput {
  date: IsoDate
  bleeding: BleedingLevel
  sensation: Sensation
  appearance: Appearance
  /** Nulo: o app calcula pela sensação e pelo aspecto. `true`/`false`: decisão dela. */
  isChange: boolean | null
  intercourse: boolean
}

export interface CycleInput {
  /** Dia 1: primeiro dia da menstruação. */
  startDate: IsoDate
  /** Dia 1 do ciclo seguinte (exclusivo). Nulo no ciclo em andamento. */
  nextStartDate: IsoDate | null
  /** Ápice confirmado por ela. */
  peakDate: IsoDate | null
  bipType: BipType
  intention: CycleIntention
}

export const guidanceCodes = [
  'avoid_heavy_bleeding',
  'avoid_menstrual_bleeding',
  'available_alternate_evening',
  'unavailable_day_after_intercourse',
  'avoid_change',
  'waiting_after_change',
  'available_evening_4th_day',
  'peak_day',
  'post_peak_count',
  'available_any_time',
  'no_observation',
] as const
export type Guidance = (typeof guidanceCodes)[number]

/** Orientações em que a relação fica disponível para quem quer espaçar a gravidez. */
const availableGuidances: ReadonlySet<Guidance> = new Set([
  'available_alternate_evening',
  'available_evening_4th_day',
  'available_any_time',
])

export interface CycleDayEvaluation<T extends CycleObservationInput = CycleObservationInput> {
  date: IsoDate
  /** 1 = primeiro dia da menstruação. */
  cycleDay: number
  /** A observação recebida, sem cópia (com os campos extras que ela tiver). */
  observation: T | null
  stamp: Stamp
  isPeak: boolean
  /** 1, 2 ou 3 nos dias de contagem após o Ápice; 4 em diante depois dela. */
  daysAfterPeak: number | null
  /** Dia tratado como mudança no PBI (Regra 3). */
  isChange: boolean
  guidance: Guidance
  /** Dia n de 3 em `waiting_after_change` e `post_peak_count`. */
  countDay: number | null
  /** Para quem quer espaçar: relação disponível neste dia (à noite ou a qualquer hora). */
  isAvailable: boolean
  /** Para quem busca a gravidez: sensação escorregadia, Ápice e dias 1 e 2 após o Ápice. */
  conceptionLikely: boolean
  ruleLabel: string
  explanation: string
}

export type CycleAlert =
  | { type: 'missing_observation'; dates: IsoDate[] }
  | { type: 'slippery_after_peak'; date: IsoDate }
  | { type: 'bleeding_outside_menstruation'; dates: IsoDate[] }
  | { type: 'possible_new_cycle'; date: IsoDate }

export interface CycleEvaluation<T extends CycleObservationInput = CycleObservationInput> {
  days: CycleDayEvaluation<T>[]
  /** Último dia da menstruação que abre o ciclo (dias seguidos com sangramento desde o dia 1). */
  menstruationEndDate: IsoDate | null
  /** Ápice usado pelas regras: o confirmado, a menos que a sensação escorregadia tenha voltado. */
  effectivePeakDate: IsoDate | null
  /** Último dia de sensação escorregadia já seguido de um dia anotado sem ela. Ela confirma. */
  probablePeakDate: IsoDate | null
  alerts: CycleAlert[]
}

export interface EvaluateCycleParams<T extends CycleObservationInput = CycleObservationInput> {
  cycle: CycleInput
  observations: T[]
  /** Hoje no Brasil. Dias depois de hoje não são avaliados. */
  today: IsoDate
}

const DAY_MS = 24 * 60 * 60 * 1000

function toUtcMs(date: IsoDate) {
  const [year, month, day] = date.split('-').map(Number)
  return Date.UTC(year, month - 1, day)
}

export function addDays(date: IsoDate, days: number): IsoDate {
  return new Date(toUtcMs(date) + days * DAY_MS).toISOString().slice(0, 10)
}

/** Dias de `from` até `to` (positivo se `to` vem depois). */
export function diffDays(from: IsoDate, to: IsoDate) {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / DAY_MS)
}

/**
 * Sugestão de "mudou em relação ao PBI?". Sangramento, sensação molhada ou escorregadia e muco
 * claro ou elástico sempre contam como mudança. No PBI seco, qualquer coisa diferente de "seca,
 * nada visto" é mudança. No PBI de fluxo, o fluxo opaco e a sensação "não mais seca" são o próprio
 * padrão. Ela pode trocar a sugestão no registro do dia.
 */
export function suggestIsChange(
  observation: Pick<CycleObservationInput, 'bleeding' | 'sensation' | 'appearance'>,
  bipType: BipType,
) {
  if (observation.bleeding !== 'none') return true
  if (observation.sensation === 'wet' || observation.sensation === 'slippery') return true
  if (observation.appearance === 'clear_strands' || observation.appearance === 'stretchy') return true
  if (bipType === 'dry') return observation.sensation !== 'dry' || observation.appearance !== 'nothing'
  return false
}

function resolveIsChange(observation: CycleObservationInput, bipType: BipType) {
  return observation.isChange ?? suggestIsChange(observation, bipType)
}

function isDryAndNothingSeen(observation: CycleObservationInput) {
  return observation.sensation === 'dry' && observation.appearance === 'nothing'
}

/** Carimbo antes do Ápice e nos dias de contagem: mudança é branco, PBI é verde ou amarelo. */
function preOvulatoryStamp(observation: CycleObservationInput, isChange: boolean): Stamp {
  if (observation.bleeding !== 'none') return 'bleeding'
  if (isChange) return 'fertile'
  return isDryAndNothingSeen(observation) ? 'dry' : 'infertile_flow'
}

/** Carimbo depois da contagem: corrimento é amarelo; sensação escorregadia volta a ser branco. */
function postOvulatoryStamp(observation: CycleObservationInput): Stamp {
  if (observation.bleeding !== 'none') return 'bleeding'
  if (observation.sensation === 'slippery') return 'fertile'
  return isDryAndNothingSeen(observation) ? 'dry' : 'infertile_flow'
}

function findMenstruationEnd(byDate: Map<IsoDate, CycleObservationInput>, startDate: IsoDate, lastDate: IsoDate) {
  let end: IsoDate | null = null
  for (let date = startDate; date <= lastDate; date = addDays(date, 1)) {
    const observation = byDate.get(date)
    if (!observation || observation.bleeding === 'none') break
    end = date
  }
  return end
}

/**
 * O Ápice só se reconhece no dia seguinte, quando a sensação escorregadia já não está presente.
 * Olha só o último dia escorregadio: se ele ainda não tem o dia seguinte anotado, ou se o dia
 * seguinte continua escorregadio, ainda não há Ápice provável.
 */
function findProbablePeak(byDate: Map<IsoDate, CycleObservationInput>, startDate: IsoDate, lastDate: IsoDate) {
  let lastSlippery: IsoDate | null = null
  for (let date = startDate; date <= lastDate; date = addDays(date, 1)) {
    if (byDate.get(date)?.sensation === 'slippery') lastSlippery = date
  }
  if (!lastSlippery) return null

  const nextDate = addDays(lastSlippery, 1)
  if (nextDate > lastDate) return null
  const next = byDate.get(nextDate)
  if (!next || next.sensation === 'slippery') return null
  return lastSlippery
}

function findSlipperyAfter(byDate: Map<IsoDate, CycleObservationInput>, peakDate: IsoDate, lastDate: IsoDate) {
  for (let date = addDays(peakDate, 1); date <= lastDate; date = addDays(date, 1)) {
    if (byDate.get(date)?.sensation === 'slippery') return date
  }
  return null
}

interface GuidanceText {
  ruleLabel: string
  explanation: string
}

function describeForAvoiding(guidance: Guidance, countDay: number | null): GuidanceText {
  switch (guidance) {
    case 'avoid_heavy_bleeding':
      return {
        ruleLabel: 'Regra 1: evitar',
        explanation: 'Dia de sangramento forte da menstruação. O sangue pode esconder o início do muco.',
      }
    case 'avoid_menstrual_bleeding':
      return {
        ruleLabel: 'Menstruação: evitar',
        explanation:
          'Ainda há sangramento, que pode esconder uma mudança. Na dúvida, evite e confirme com a instrutora.',
      }
    case 'available_alternate_evening':
      return {
        ruleLabel: 'Regra 2: disponível à noite',
        explanation:
          'Dia de PBI. Relação disponível à noite, depois de observar o dia todo. Em noites alternadas: o dia seguinte precisa ser observado sem líquido seminal.',
      }
    case 'unavailable_day_after_intercourse':
      return {
        ruleLabel: 'Regra 2: dia seguinte à relação',
        explanation:
          'O líquido seminal pode mascarar o muco hoje. Evite e observe; se amanhã for PBI, a noite volta a ficar disponível.',
      }
    case 'avoid_change':
      return {
        ruleLabel: 'Regra 3: evitar',
        explanation: 'Houve mudança no PBI (sensação, muco ou sangramento). Evite até contar 3 dias de volta ao PBI.',
      }
    case 'waiting_after_change':
      return {
        ruleLabel: `Regra 3: dia ${countDay} de 3 de volta ao PBI`,
        explanation: 'Continue evitando. A relação volta a ficar disponível na noite do 4º dia de PBI.',
      }
    case 'available_evening_4th_day':
      return {
        ruleLabel: 'Regra 3: disponível à noite',
        explanation: '4º dia de volta ao PBI. Relação disponível à noite; depois, noites alternadas (Regra 2).',
      }
    case 'peak_day':
      return {
        ruleLabel: 'Ápice: evitar',
        explanation:
          'Último dia de sensação escorregadia, o dia mais fértil do ciclo. Depois dele vêm os dias 1, 2 e 3 de contagem.',
      }
    case 'post_peak_count':
      return {
        ruleLabel: `Regra do Ápice: dia ${countDay} de 3`,
        explanation: 'Evite. Desde o início do 4º dia após o Ápice, a relação fica disponível a qualquer hora.',
      }
    case 'available_any_time':
      return {
        ruleLabel: 'Regra do Ápice: disponível',
        explanation: 'A partir do 4º dia após o Ápice, disponível a qualquer hora até a próxima menstruação.',
      }
    case 'no_observation':
      return {
        ruleLabel: 'Sem observação',
        explanation: 'Sem a anotação deste dia não dá para avaliar. Na dúvida, trate como possivelmente fértil.',
      }
  }
}

function describeForAchieving(day: Pick<CycleDayEvaluation, 'guidance' | 'conceptionLikely' | 'daysAfterPeak'>) {
  if (day.guidance === 'peak_day') {
    return { ruleLabel: 'Ápice: dia mais fértil', explanation: 'Último dia de sensação escorregadia.' }
  }
  if (day.conceptionLikely && day.daysAfterPeak) {
    return {
      ruleLabel: 'Ainda fértil',
      explanation: `Dia ${day.daysAfterPeak} após o Ápice: ainda há possibilidade de concepção.`,
    }
  }
  if (day.conceptionLikely) {
    return {
      ruleLabel: 'Maior possibilidade de concepção',
      explanation: 'Sensação escorregadia: são os dias mais férteis do ciclo.',
    }
  }
  if (day.guidance === 'post_peak_count') {
    return { ruleLabel: 'Fim da fase fértil', explanation: 'A fase fértil termina no fim do 3º dia após o Ápice.' }
  }
  if (
    day.guidance === 'avoid_change' ||
    day.guidance === 'waiting_after_change' ||
    day.guidance === 'unavailable_day_after_intercourse' ||
    day.guidance === 'no_observation'
  ) {
    return {
      ruleLabel: 'Possivelmente fértil',
      explanation: 'Aguarde a sensação escorregadia: é quando a concepção é mais provável.',
    }
  }
  return {
    ruleLabel: 'Pouca possibilidade de concepção',
    explanation: 'Dia reconhecido como infértil pelas regras do método.',
  }
}

type DayBase<T extends CycleObservationInput> = Omit<
  CycleDayEvaluation<T>,
  'isAvailable' | 'conceptionLikely' | 'ruleLabel' | 'explanation'
>

function finishDay<T extends CycleObservationInput>(
  base: DayBase<T>,
  intention: CycleIntention,
): CycleDayEvaluation<T> {
  const conceptionLikely =
    base.isPeak ||
    (base.daysAfterPeak !== null && base.daysAfterPeak <= 2) ||
    (base.daysAfterPeak === null && base.observation?.sensation === 'slippery')
  const withFlags = { ...base, isAvailable: availableGuidances.has(base.guidance), conceptionLikely }
  const text =
    intention === 'achieve' ? describeForAchieving(withFlags) : describeForAvoiding(base.guidance, base.countDay)
  return { ...withFlags, ...text }
}

/**
 * Avalia o ciclo dia a dia, do dia 1 até hoje (ou até a véspera do ciclo seguinte).
 *
 * Decisões conservadoras:
 * - Dia sem anotação nunca é disponível e, antes do Ápice, conta como mudança: depois dele é
 *   preciso contar de novo 3 dias de PBI (Regra 3).
 * - O Ápice só vale quando ela o confirma. O Ápice provável é apenas sugerido.
 * - Se a sensação escorregadia volta depois do Ápice confirmado, ele deixa de valer e as Regras
 *   dos Primeiros Dias voltam a ser aplicadas.
 */
export function evaluateCycle<T extends CycleObservationInput>({
  cycle,
  observations,
  today,
}: EvaluateCycleParams<T>): CycleEvaluation<T> {
  const cycleLastDate = cycle.nextStartDate ? addDays(cycle.nextStartDate, -1) : today
  const lastDate = cycleLastDate < today ? cycleLastDate : today

  const byDate = new Map<IsoDate, T>()
  for (const observation of observations) {
    if (observation.date >= cycle.startDate && observation.date <= lastDate) {
      byDate.set(observation.date, observation)
    }
  }

  const menstruationEndDate = findMenstruationEnd(byDate, cycle.startDate, lastDate)
  const probablePeakDate = findProbablePeak(byDate, cycle.startDate, lastDate)

  const confirmedPeak =
    cycle.peakDate && cycle.peakDate >= cycle.startDate && cycle.peakDate <= lastDate ? cycle.peakDate : null
  const slipperyAfterPeak = confirmedPeak ? findSlipperyAfter(byDate, confirmedPeak, lastDate) : null
  const effectivePeakDate = slipperyAfterPeak ? null : confirmedPeak

  const days: CycleDayEvaluation<T>[] = []
  const missingDates: IsoDate[] = []
  const bleedingOutsideDates: IsoDate[] = []
  let possibleNewCycleDate: IsoDate | null = null

  let isChangeActive = false
  let bipDaysAfterChange = 0
  let hadIntercourseYesterday = false

  for (let date = cycle.startDate; date <= lastDate; date = addDays(date, 1)) {
    const observation = byDate.get(date) ?? null
    const cycleDay = diffDays(cycle.startDate, date) + 1
    const isMenstruation = menstruationEndDate !== null && date <= menstruationEndDate
    const daysAfterPeak = effectivePeakDate && date > effectivePeakDate ? diffDays(effectivePeakDate, date) : null
    const isPeak = date === effectivePeakDate

    if (!observation && date < today) missingDates.push(date)

    const push = (base: Omit<DayBase<T>, 'date' | 'cycleDay' | 'observation' | 'isPeak' | 'daysAfterPeak'>) => {
      days.push(finishDay({ date, cycleDay, observation, isPeak, daysAfterPeak, ...base }, cycle.intention))
    }

    // Depois do Ápice: contagem 1-2-3 em dias de calendário, depois fase infértil até a menstruação.
    if (daysAfterPeak !== null) {
      const isCounting = daysAfterPeak <= 3
      if (!observation) {
        push({
          stamp: 'missing',
          isChange: false,
          guidance: isCounting ? 'post_peak_count' : 'no_observation',
          countDay: isCounting ? daysAfterPeak : null,
        })
        continue
      }

      const isChange = isCounting && resolveIsChange(observation, cycle.bipType)
      if (!isCounting && observation.bleeding !== 'none' && !possibleNewCycleDate) possibleNewCycleDate = date
      push({
        stamp: isCounting ? preOvulatoryStamp(observation, isChange) : postOvulatoryStamp(observation),
        isChange,
        guidance: isCounting ? 'post_peak_count' : 'available_any_time',
        countDay: isCounting ? daysAfterPeak : null,
      })
      continue
    }

    if (!observation) {
      push({ stamp: 'missing', isChange: false, guidance: 'no_observation', countDay: null })
      if (!isMenstruation) {
        isChangeActive = true
        bipDaysAfterChange = 0
      }
      hadIntercourseYesterday = false
      continue
    }

    if (isMenstruation) {
      push({
        stamp: 'bleeding',
        isChange: false,
        guidance: observation.bleeding === 'heavy' ? 'avoid_heavy_bleeding' : 'avoid_menstrual_bleeding',
        countDay: null,
      })
      isChangeActive = false
      bipDaysAfterChange = 0
      hadIntercourseYesterday = observation.intercourse
      continue
    }

    const isChange = resolveIsChange(observation, cycle.bipType)
    if (observation.bleeding !== 'none') bleedingOutsideDates.push(date)

    if (isPeak) {
      push({ stamp: preOvulatoryStamp(observation, isChange), isChange, guidance: 'peak_day', countDay: null })
      hadIntercourseYesterday = observation.intercourse
      continue
    }

    if (isChange) {
      push({ stamp: preOvulatoryStamp(observation, true), isChange, guidance: 'avoid_change', countDay: null })
      isChangeActive = true
      bipDaysAfterChange = 0
    } else if (hadIntercourseYesterday) {
      // O dia não pode ser confirmado como PBI: não libera nem entra na contagem da Regra 3.
      push({ stamp: 'fertile', isChange, guidance: 'unavailable_day_after_intercourse', countDay: null })
    } else if (isChangeActive) {
      bipDaysAfterChange += 1
      const stamp = preOvulatoryStamp(observation, false)
      if (bipDaysAfterChange <= 3) {
        push({ stamp, isChange, guidance: 'waiting_after_change', countDay: bipDaysAfterChange })
      } else {
        push({ stamp, isChange, guidance: 'available_evening_4th_day', countDay: null })
        isChangeActive = false
        bipDaysAfterChange = 0
      }
    } else {
      push({
        stamp: preOvulatoryStamp(observation, false),
        isChange,
        guidance: 'available_alternate_evening',
        countDay: null,
      })
    }

    hadIntercourseYesterday = observation.intercourse
  }

  const alerts: CycleAlert[] = []
  if (slipperyAfterPeak) alerts.push({ type: 'slippery_after_peak', date: slipperyAfterPeak })
  if (bleedingOutsideDates.length > 0)
    alerts.push({ type: 'bleeding_outside_menstruation', dates: bleedingOutsideDates })
  if (possibleNewCycleDate) alerts.push({ type: 'possible_new_cycle', date: possibleNewCycleDate })
  if (missingDates.length > 0) alerts.push({ type: 'missing_observation', dates: missingDates })

  return { days, menstruationEndDate, effectivePeakDate, probablePeakDate, alerts }
}

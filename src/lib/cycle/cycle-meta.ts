/**
 * Vocabulário do Método de Ovulação Billings (MOB) usado no módulo Ciclo.
 *
 * Os termos seguem o material da CENPLAFAM (WOOMB Brasil): sensação na vulva, aspecto do que se vê,
 * Padrão Básico de Infertilidade (PBI), Ponto de Mudança e Ápice. Os carimbos seguem a convenção
 * Billings (não a do Modelo Creighton): cada dia leva cor e símbolo, como no gráfico de papel.
 *
 * Estas listas são a fonte única dos valores: os enums do banco e os formulários partem daqui.
 */

export const bleedingLevels = ['none', 'spotting', 'light', 'moderate', 'heavy'] as const
export type BleedingLevel = (typeof bleedingLevels)[number]

export const sensations = ['dry', 'not_dry', 'wet', 'slippery'] as const
export type Sensation = (typeof sensations)[number]

export const appearances = ['nothing', 'opaque_sticky', 'clear_strands', 'stretchy'] as const
export type Appearance = (typeof appearances)[number]

export const bipTypes = ['dry', 'unchanging_flow', 'combined'] as const
export type BipType = (typeof bipTypes)[number]

export const cycleIntentions = ['avoid', 'achieve'] as const
export type CycleIntention = (typeof cycleIntentions)[number]

export const dayFactors = [
  'poor_sleep',
  'stress',
  'illness',
  'travel',
  'diet_change',
  'medication',
  'intense_exercise',
  'other',
] as const
export type DayFactor = (typeof dayFactors)[number]

export const stamps = ['bleeding', 'dry', 'fertile', 'infertile_flow', 'missing'] as const
export type Stamp = (typeof stamps)[number]

export interface OptionMeta {
  label: string
  description?: string
}

export const bleedingMeta = {
  none: { label: 'Sem sangramento' },
  spotting: { label: 'Manchas' },
  light: { label: 'Leve' },
  moderate: { label: 'Moderado' },
  heavy: { label: 'Forte' },
} satisfies Record<BleedingLevel, OptionMeta>

export const sensationMeta = {
  dry: { label: 'Seca', description: 'Nada sentido na vulva' },
  not_dry: { label: 'Não mais seca', description: 'Úmida, já não está seca' },
  wet: { label: 'Molhada' },
  slippery: { label: 'Escorregadia', description: 'Lubrificada, desliza' },
} satisfies Record<Sensation, OptionMeta>

export const appearanceMeta = {
  nothing: { label: 'Nada visto' },
  opaque_sticky: { label: 'Muco opaco, pegajoso' },
  clear_strands: { label: 'Fios claros de muco' },
  stretchy: { label: 'Como clara de ovo crua', description: 'Transparente, elástico, liso' },
} satisfies Record<Appearance, OptionMeta>

export const bipTypeMeta = {
  dry: { label: 'Seco', description: 'Secura vulvar: nada sentido, nada visto' },
  unchanging_flow: { label: 'Fluxo sem mudança', description: 'Fluxo igual dia após dia, na sensação e no aspecto' },
  combined: { label: 'Seco e fluxo sem mudança', description: 'Combinação de dias secos e de fluxo inalterado' },
} satisfies Record<BipType, OptionMeta>

export const cycleIntentionMeta = {
  avoid: { label: 'Espaçar a gravidez' },
  achieve: { label: 'Buscar a gravidez' },
} satisfies Record<CycleIntention, OptionMeta>

export const dayFactorMeta = {
  poor_sleep: { label: 'Sono ruim' },
  stress: { label: 'Estresse' },
  illness: { label: 'Doença ou febre' },
  travel: { label: 'Viagem' },
  diet_change: { label: 'Mudança na alimentação' },
  medication: { label: 'Medicamento' },
  intense_exercise: { label: 'Exercício intenso' },
  other: { label: 'Outro' },
} satisfies Record<DayFactor, OptionMeta>

export type StampColor = 'red' | 'green' | 'white' | 'yellow' | 'none'

/** Carimbo do gráfico: cor do selo, símbolo equivalente e o que indica. */
export const stampMeta = {
  bleeding: { label: 'Sangramento', color: 'red', symbol: '•', description: 'Sangramento ou manchas' },
  dry: { label: 'Seco', color: 'green', symbol: '|', description: 'Sensação seca, nada visto' },
  fertile: {
    label: 'Possivelmente fértil',
    color: 'white',
    symbol: 'O',
    description: 'Muco ou mudança no PBI; também o dia seguinte à relação antes do Ápice',
  },
  infertile_flow: {
    label: 'Fluxo infértil',
    color: 'yellow',
    symbol: '=',
    description: 'Fluxo sem mudança do PBI ou corrimento depois da fase fértil',
  },
  missing: { label: 'Sem registro', color: 'none', symbol: '?', description: 'Dia sem observação anotada' },
} satisfies Record<Stamp, OptionMeta & { color: StampColor; symbol: string }>

import { date, pgEnum, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core'
import { z } from 'zod'

import { bipTypes, cycleIntentions } from '@/lib/cycle/cycle-meta'

import { cycleBipTypeEnum, cycleChartsTable } from './cycle-chart-schema'

export const cycleIntentionEnum = pgEnum('cycle_intention', cycleIntentions)

/**
 * Ciclo do gráfico: começa no primeiro dia da menstruação e termina na véspera do ciclo seguinte
 * (o fim não é guardado). As observações não apontam para o ciclo: pertencem ao gráfico e à data,
 * então mudar o início de um ciclo não exige mover registros.
 */
export const cyclesTable = pgTable(
  'cycles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    chartId: uuid('chart_id')
      .notNull()
      .references(() => cycleChartsTable.id, { onDelete: 'cascade' }),
    /** Dia 1: primeiro dia da menstruação (`YYYY-MM-DD`). */
    startDate: date('start_date', { mode: 'string' }).notNull(),
    /** Ápice confirmado por ela; o app só sugere. */
    peakDate: date('peak_date', { mode: 'string' }),
    bipType: cycleBipTypeEnum('bip_type').notNull().default('dry'),
    bipDescription: text('bip_description'),
    intention: cycleIntentionEnum('intention').notNull().default('avoid'),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at'),
  },
  table => [unique('cycles_chart_start_date_unique').on(table.chartId, table.startDate)],
)

const isoDateSchema = z.iso.date('Data deve estar no formato AAAA-MM-DD')
const notesSchema = z.string().trim().max(1000, 'Notas devem ter no máximo 1000 caracteres')

export const createCycleSchema = z.object({
  startDate: isoDateSchema,
  intention: z.enum(cycleIntentions).optional(),
  /** Sem valor, o ciclo herda o PBI padrão do gráfico. */
  bipType: z.enum(bipTypes).optional(),
  bipDescription: z.string().trim().max(500).nullable().optional(),
  notes: notesSchema.nullable().optional(),
})

export const updateCycleSchema = createCycleSchema.partial().extend({
  peakDate: isoDateSchema.nullable().optional(),
})

export type Cycle = typeof cyclesTable.$inferSelect
export type NewCycle = typeof cyclesTable.$inferInsert
export type CreateCycleValues = z.infer<typeof createCycleSchema>
export type UpdateCycleValues = z.infer<typeof updateCycleSchema>

/** Ciclo com o dia 1 do ciclo seguinte (nulo no ciclo em andamento), como o motor de regras espera. */
export interface CycleWithBounds extends Cycle {
  nextStartDate: string | null
}

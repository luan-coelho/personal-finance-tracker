import { sql } from 'drizzle-orm'
import { boolean, date, pgEnum, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core'
import { z } from 'zod'

import { appearances, bleedingLevels, dayFactors, sensations } from '@/lib/cycle/cycle-meta'

import { cycleChartsTable } from './cycle-chart-schema'
import { usersTable } from './user-schema'

export const cycleBleedingEnum = pgEnum('cycle_bleeding', bleedingLevels)
export const cycleSensationEnum = pgEnum('cycle_sensation', sensations)
export const cycleAppearanceEnum = pgEnum('cycle_appearance', appearances)

/**
 * Observação do dia no Método de Ovulação Billings: a característica mais fértil sentida e vista
 * na vulva durante o dia, anotada à noite. Uma por dia em cada gráfico.
 */
export const cycleObservationsTable = pgTable(
  'cycle_observations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    chartId: uuid('chart_id')
      .notNull()
      .references(() => cycleChartsTable.id, { onDelete: 'cascade' }),
    date: date('date', { mode: 'string' }).notNull(),
    bleeding: cycleBleedingEnum('bleeding').notNull().default('none'),
    sensation: cycleSensationEnum('sensation').notNull().default('dry'),
    appearance: cycleAppearanceEnum('appearance').notNull().default('nothing'),
    /** As palavras dela sobre o dia. */
    description: text('description'),
    /** Nulo: o app calcula a mudança no PBI. `true`/`false`: decisão dela. */
    isChange: boolean('is_change'),
    intercourse: boolean('intercourse').notNull().default(false),
    /** Fatores do dia que podem mexer no ciclo (sono ruim, estresse...). */
    factors: text('factors').array().notNull().default(sql`'{}'::text[]`),
    notes: text('notes'),
    createdBy: uuid('created_by').references(() => usersTable.id, { onDelete: 'set null' }),
    updatedBy: uuid('updated_by').references(() => usersTable.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at'),
  },
  table => [unique('cycle_observations_chart_date_unique').on(table.chartId, table.date)],
)

export const upsertCycleObservationSchema = z.object({
  date: z.iso.date('Data deve estar no formato AAAA-MM-DD'),
  bleeding: z.enum(bleedingLevels),
  sensation: z.enum(sensations),
  appearance: z.enum(appearances),
  description: z.string().trim().max(500, 'Descrição deve ter no máximo 500 caracteres').nullable().optional(),
  isChange: z.boolean().nullable().default(null),
  intercourse: z.boolean().default(false),
  factors: z.array(z.enum(dayFactors)).default([]),
  notes: z.string().trim().max(1000, 'Notas devem ter no máximo 1000 caracteres').nullable().optional(),
})

export type CycleObservation = typeof cycleObservationsTable.$inferSelect
export type NewCycleObservation = typeof cycleObservationsTable.$inferInsert
export type UpsertCycleObservationValues = z.infer<typeof upsertCycleObservationSchema>

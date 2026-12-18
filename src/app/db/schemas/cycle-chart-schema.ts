import { pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { z } from 'zod'

import { bipTypes } from '@/lib/cycle/cycle-meta'

import { usersTable } from './user-schema'

/** Tipo de Padrão Básico de Infertilidade (PBI) do Método de Ovulação Billings. */
export const cycleBipTypeEnum = pgEnum('cycle_bip_type', bipTypes)

/**
 * Gráfico do casal no módulo Ciclo. Ela é a dona (`ownerId`); o marido entra como parceiro e
 * registra e edita tudo igual a ela. Cada pessoa participa de no máximo um gráfico.
 */
export const cycleChartsTable = pgTable('cycle_charts', {
  id: uuid('id').primaryKey().defaultRandom(),
  ownerId: uuid('owner_id')
    .notNull()
    .unique()
    .references(() => usersTable.id, { onDelete: 'cascade' }),
  partnerId: uuid('partner_id')
    .unique()
    .references(() => usersTable.id, { onDelete: 'set null' }),
  /** PBI padrão, copiado para cada ciclo novo. */
  bipType: cycleBipTypeEnum('bip_type').notNull().default('dry'),
  /** O PBI nas palavras dela. */
  bipDescription: text('bip_description'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at'),
})

const bipDescriptionSchema = z.string().trim().max(500, 'Descrição deve ter no máximo 500 caracteres')

export const createCycleChartSchema = z.object({
  bipType: z.enum(bipTypes).default('dry'),
  bipDescription: bipDescriptionSchema.optional(),
})

export const updateCycleChartSchema = z.object({
  bipType: z.enum(bipTypes).optional(),
  bipDescription: bipDescriptionSchema.nullable().optional(),
  /** E-mail de quem já entrou no app; `null` remove o parceiro. */
  partnerEmail: z.string().trim().toLowerCase().email('E-mail deve ter um formato válido').nullable().optional(),
})

export type CycleChart = typeof cycleChartsTable.$inferSelect
export type NewCycleChart = typeof cycleChartsTable.$inferInsert
export type CreateCycleChartValues = z.infer<typeof createCycleChartSchema>
export type UpdateCycleChartValues = z.infer<typeof updateCycleChartSchema>

export interface CycleChartMember {
  id: string
  name: string
  email: string
  image: string | null
}

/** Resposta de `GET /api/cycle/chart`: o gráfico de quem está logado, se houver. */
export interface CycleChartWithMembers extends CycleChart {
  owner: CycleChartMember
  partner: CycleChartMember | null
  /** Papel de quem está logado no gráfico. */
  role: 'owner' | 'partner'
}

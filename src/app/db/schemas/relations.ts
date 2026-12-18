import { relations } from 'drizzle-orm'

import { budgetsTable } from './budget-schema'
import { cycleChartsTable } from './cycle-chart-schema'
import { cycleObservationsTable } from './cycle-observation-schema'
import { cyclesTable } from './cycle-schema'
import { pushSubscriptionsTable } from './push-subscription-schema'
import { reserveMovementsTable } from './reserve-movement-schema'
import { reservesTable } from './reserve-schema'
import { spaceMembersTable } from './space-member-schema'
import { spacesTable } from './space-schema'
import { transactionsTable } from './transaction-schema'
import { usersTable } from './user-schema'

// Relacionamentos do usuário
export const usersRelations = relations(usersTable, ({ many }) => ({
  ownedSpaces: many(spacesTable),
  transactions: many(transactionsTable),
  spaceMemberships: many(spaceMembersTable),
  reserveMovements: many(reserveMovementsTable),
  budgets: many(budgetsTable),
  pushSubscriptions: many(pushSubscriptionsTable),
}))

// Relacionamentos do espaço
export const spacesRelations = relations(spacesTable, ({ one, many }) => ({
  owner: one(usersTable, {
    fields: [spacesTable.ownerId],
    references: [usersTable.id],
  }),
  transactions: many(transactionsTable),
  members: many(spaceMembersTable),
  reserves: many(reservesTable),
  budgets: many(budgetsTable),
}))

// Relacionamentos da transação
export const transactionsRelations = relations(transactionsTable, ({ one }) => ({
  space: one(spacesTable, {
    fields: [transactionsTable.spaceId],
    references: [spacesTable.id],
  }),
  user: one(usersTable, {
    fields: [transactionsTable.userId],
    references: [usersTable.id],
  }),
}))

// Relacionamentos dos membros do espaço
export const spaceMembersRelations = relations(spaceMembersTable, ({ one }) => ({
  space: one(spacesTable, {
    fields: [spaceMembersTable.spaceId],
    references: [spacesTable.id],
  }),
  user: one(usersTable, {
    fields: [spaceMembersTable.userId],
    references: [usersTable.id],
  }),
}))

// Relacionamentos das reservas
export const reservesRelations = relations(reservesTable, ({ one, many }) => ({
  space: one(spacesTable, {
    fields: [reservesTable.spaceId],
    references: [spacesTable.id],
  }),
  movements: many(reserveMovementsTable),
}))

// Relacionamentos das movimentações de reservas
export const reserveMovementsRelations = relations(reserveMovementsTable, ({ one }) => ({
  reserve: one(reservesTable, {
    fields: [reserveMovementsTable.reserveId],
    references: [reservesTable.id],
  }),
  user: one(usersTable, {
    fields: [reserveMovementsTable.userId],
    references: [usersTable.id],
  }),
}))

// Relacionamentos dos orçamentos
export const budgetsRelations = relations(budgetsTable, ({ one }) => ({
  space: one(spacesTable, {
    fields: [budgetsTable.spaceId],
    references: [spacesTable.id],
  }),
  createdBy: one(usersTable, {
    fields: [budgetsTable.createdById],
    references: [usersTable.id],
  }),
}))

// Relacionamentos do módulo Ciclo (Método de Ovulação Billings)
export const cycleChartsRelations = relations(cycleChartsTable, ({ one, many }) => ({
  owner: one(usersTable, {
    fields: [cycleChartsTable.ownerId],
    references: [usersTable.id],
    relationName: 'cycleChartOwner',
  }),
  partner: one(usersTable, {
    fields: [cycleChartsTable.partnerId],
    references: [usersTable.id],
    relationName: 'cycleChartPartner',
  }),
  cycles: many(cyclesTable),
  observations: many(cycleObservationsTable),
}))

export const cyclesRelations = relations(cyclesTable, ({ one }) => ({
  chart: one(cycleChartsTable, {
    fields: [cyclesTable.chartId],
    references: [cycleChartsTable.id],
  }),
}))

export const cycleObservationsRelations = relations(cycleObservationsTable, ({ one }) => ({
  chart: one(cycleChartsTable, {
    fields: [cycleObservationsTable.chartId],
    references: [cycleChartsTable.id],
  }),
}))

export const pushSubscriptionsRelations = relations(pushSubscriptionsTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [pushSubscriptionsTable.userId],
    references: [usersTable.id],
  }),
}))

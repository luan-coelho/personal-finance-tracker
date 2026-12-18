import { relations } from 'drizzle-orm'

import { budgetsTable } from './budget-schema'
import { cycleChartsTable } from './cycle-chart-schema'
import { cycleObservationsTable } from './cycle-observation-schema'
import { cyclesTable } from './cycle-schema'
import { plannerAttachmentsTable } from './planner-attachment-schema'
import { plannerFoldersTable } from './planner-folder-schema'
import { plannerNotesTable } from './planner-note-schema'
import { plannerRoutineItemsTable, plannerRoutinesTable } from './planner-routine-schema'
import { plannerTasksTable } from './planner-task-schema'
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

// Relacionamentos do módulo Planner
export const plannerFoldersRelations = relations(plannerFoldersTable, ({ one, many }) => ({
  space: one(spacesTable, {
    fields: [plannerFoldersTable.spaceId],
    references: [spacesTable.id],
  }),
  parent: one(plannerFoldersTable, {
    fields: [plannerFoldersTable.parentId],
    references: [plannerFoldersTable.id],
    relationName: 'plannerFolderParent',
  }),
  children: many(plannerFoldersTable, { relationName: 'plannerFolderParent' }),
  notes: many(plannerNotesTable),
  tasks: many(plannerTasksTable),
}))

export const plannerNotesRelations = relations(plannerNotesTable, ({ one, many }) => ({
  space: one(spacesTable, {
    fields: [plannerNotesTable.spaceId],
    references: [spacesTable.id],
  }),
  folder: one(plannerFoldersTable, {
    fields: [plannerNotesTable.folderId],
    references: [plannerFoldersTable.id],
  }),
  attachments: many(plannerAttachmentsTable),
}))

export const plannerTasksRelations = relations(plannerTasksTable, ({ one }) => ({
  space: one(spacesTable, {
    fields: [plannerTasksTable.spaceId],
    references: [spacesTable.id],
  }),
  folder: one(plannerFoldersTable, {
    fields: [plannerTasksTable.folderId],
    references: [plannerFoldersTable.id],
  }),
}))

export const plannerAttachmentsRelations = relations(plannerAttachmentsTable, ({ one }) => ({
  note: one(plannerNotesTable, {
    fields: [plannerAttachmentsTable.noteId],
    references: [plannerNotesTable.id],
  }),
}))

export const plannerRoutinesRelations = relations(plannerRoutinesTable, ({ one, many }) => ({
  space: one(spacesTable, {
    fields: [plannerRoutinesTable.spaceId],
    references: [spacesTable.id],
  }),
  creator: one(usersTable, {
    fields: [plannerRoutinesTable.createdBy],
    references: [usersTable.id],
  }),
  items: many(plannerRoutineItemsTable),
}))

export const plannerRoutineItemsRelations = relations(plannerRoutineItemsTable, ({ one }) => ({
  routine: one(plannerRoutinesTable, {
    fields: [plannerRoutineItemsTable.routineId],
    references: [plannerRoutinesTable.id],
  }),
}))

// Re-export for convenience
import { budgetsTable } from './budget-schema'
import { categoriesTable } from './category-schema'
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
import { tagsTable } from './tag-schema'
import { transactionsTable } from './transaction-schema'
import { usersTable } from './user-schema'

// Export all schemas and types
export * from './budget-schema'
export * from './category-schema'
export * from './cycle-chart-schema'
export * from './cycle-observation-schema'
export * from './cycle-schema'
export * from './planner-attachment-schema'
export * from './planner-folder-schema'
export * from './planner-note-schema'
export * from './planner-routine-schema'
export * from './planner-task-schema'
export * from './push-subscription-schema'
export * from './relations'
export * from './reserve-movement-schema'
export * from './reserve-schema'
export * from './space-member-schema'
export * from './space-schema'
export * from './tag-schema'
export * from './transaction-schema'
export * from './user-schema'

export const schema = {
  budgetsTable,
  categoriesTable,
  cycleChartsTable,
  cycleObservationsTable,
  cyclesTable,
  plannerAttachmentsTable,
  plannerFoldersTable,
  plannerNotesTable,
  plannerRoutineItemsTable,
  plannerRoutinesTable,
  plannerTasksTable,
  pushSubscriptionsTable,
  reserveMovementsTable,
  reservesTable,
  spaceMembersTable,
  spacesTable,
  tagsTable,
  transactionsTable,
  usersTable,
}

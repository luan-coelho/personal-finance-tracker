import { boolean, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { z } from 'zod'

import { usersTable } from './user-schema'

/** Inscrição de Web Push de um aparelho. Usada pelo lembrete do Ciclo e pelo resumo do Planner. */
export const pushSubscriptionsTable = pgTable('push_subscriptions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .references(() => usersTable.id, { onDelete: 'cascade' }),
  endpoint: text('endpoint').notNull().unique(),
  p256dh: text('p256dh').notNull(),
  auth: text('auth').notNull(),
  userAgent: text('user_agent'),
  /** Recebe o lembrete da noite para anotar a observação do dia. */
  cycleReminder: boolean('cycle_reminder').notNull().default(true),
  /** Recebe de manhã o resumo das tarefas do dia e das atrasadas do Planner. */
  plannerDigest: boolean('planner_digest').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at'),
})

export type PushSubscription = typeof pushSubscriptionsTable.$inferSelect
export type NewPushSubscription = typeof pushSubscriptionsTable.$inferInsert

/** Corpo de `POST /api/push-subscriptions`: o `PushSubscription.toJSON()` do navegador. */
export const savePushSubscriptionSchema = z.object({
  endpoint: z.url('Endpoint inválido').max(2048),
  keys: z.object({
    p256dh: z.string().min(1).max(256),
    auth: z.string().min(1).max(256),
  }),
})

export const pushEndpointSchema = z.object({
  endpoint: z.url('Endpoint inválido').max(2048),
})

/** Corpo de `POST /api/push-subscriptions/preferences`: lê e, se vier, muda as preferências do aparelho. */
export const pushPreferencesSchema = z.object({
  endpoint: z.url('Endpoint inválido').max(2048),
  plannerDigest: z.boolean().optional(),
})

export type SavePushSubscriptionValues = z.infer<typeof savePushSubscriptionSchema>
export type PushPreferencesValues = z.infer<typeof pushPreferencesSchema>

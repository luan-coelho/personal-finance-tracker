import { eq, inArray, or } from 'drizzle-orm'

import { db } from '@/app/db'
import {
  type CycleChart,
  type CycleChartMember,
  type CycleChartWithMembers,
  cycleChartsTable,
  type NewCycleChart,
} from '@/app/db/schemas/cycle-chart-schema'
import { usersTable } from '@/app/db/schemas/user-schema'

const memberColumns = {
  id: usersTable.id,
  name: usersTable.name,
  email: usersTable.email,
  image: usersTable.image,
}

export class CycleChartService {
  /** Gráfico em que o usuário participa, como dona ou parceiro. */
  static async findForUser(userId: string): Promise<CycleChart | null> {
    const [chart] = await db
      .select()
      .from(cycleChartsTable)
      .where(or(eq(cycleChartsTable.ownerId, userId), eq(cycleChartsTable.partnerId, userId)))
      .limit(1)

    return chart || null
  }

  static async findById(id: string): Promise<CycleChart | null> {
    const [chart] = await db.select().from(cycleChartsTable).where(eq(cycleChartsTable.id, id)).limit(1)

    return chart || null
  }

  /** Acrescenta dona e parceiro (nome, e-mail, foto) e o papel de quem pediu. */
  static async withMembers(chart: CycleChart, userId: string): Promise<CycleChartWithMembers> {
    const memberIds = chart.partnerId ? [chart.ownerId, chart.partnerId] : [chart.ownerId]
    const members: CycleChartMember[] = await db
      .select(memberColumns)
      .from(usersTable)
      .where(inArray(usersTable.id, memberIds))

    const owner = members.find(member => member.id === chart.ownerId)
    if (!owner) {
      throw new Error('Dona do gráfico não encontrada')
    }

    return {
      ...chart,
      owner,
      partner: members.find(member => member.id === chart.partnerId) ?? null,
      role: chart.ownerId === userId ? 'owner' : 'partner',
    }
  }

  static async create(data: NewCycleChart): Promise<CycleChart> {
    const [chart] = await db
      .insert(cycleChartsTable)
      .values({ ...data, createdAt: new Date() })
      .returning()

    return chart
  }

  static async update(id: string, data: Partial<Omit<NewCycleChart, 'id' | 'ownerId'>>): Promise<CycleChart | null> {
    const [chart] = await db
      .update(cycleChartsTable)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(cycleChartsTable.id, id))
      .returning()

    return chart || null
  }

  static async findUserByEmail(email: string): Promise<CycleChartMember | null> {
    const [user] = await db.select(memberColumns).from(usersTable).where(eq(usersTable.email, email)).limit(1)

    return user || null
  }
}

import { type NextRequest, NextResponse } from 'next/server'

import { createCycleChartSchema, updateCycleChartSchema } from '@/app/db/schemas/cycle-chart-schema'

import { getCurrentSession } from '@/lib/auth'
import { cycleErrorResponse } from '@/lib/cycle/cycle-api'
import { getChartContext } from '@/lib/cycle-access'

import { CycleChartService } from '@/services/cycle-chart-service'

/** Gráfico de quem está logado, ou `{ chart: null }` se ainda não participa de nenhum. */
export async function GET() {
  try {
    const session = await getCurrentSession()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
    }

    const chart = await CycleChartService.findForUser(session.user.id)
    if (!chart) {
      return NextResponse.json({ chart: null })
    }

    return NextResponse.json({ chart: await CycleChartService.withMembers(chart, session.user.id) })
  } catch (error) {
    return cycleErrorResponse(error, 'Erro ao buscar o gráfico do ciclo')
  }
}

/** Cria o gráfico com quem está logado como dona. */
export async function POST(request: NextRequest) {
  try {
    const session = await getCurrentSession()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
    }

    const existing = await CycleChartService.findForUser(session.user.id)
    if (existing) {
      return NextResponse.json({ error: 'Você já participa de um gráfico do ciclo' }, { status: 409 })
    }

    const data = createCycleChartSchema.parse(await request.json())
    const chart = await CycleChartService.create({
      ownerId: session.user.id,
      bipType: data.bipType,
      bipDescription: data.bipDescription || null,
    })

    return NextResponse.json({ chart: await CycleChartService.withMembers(chart, session.user.id) }, { status: 201 })
  } catch (error) {
    return cycleErrorResponse(error, 'Erro ao criar o gráfico do ciclo', 'Você já participa de um gráfico do ciclo')
  }
}

/** Altera o PBI padrão e, só para a dona, o parceiro (por e-mail de quem já entrou no app). */
export async function PATCH(request: NextRequest) {
  try {
    const context = await getChartContext()
    if (!context.ok) {
      return NextResponse.json({ error: context.error }, { status: context.status })
    }

    const { chart, userId } = context
    const data = updateCycleChartSchema.parse(await request.json())
    const changes: Parameters<typeof CycleChartService.update>[1] = {}

    if (data.bipType) changes.bipType = data.bipType
    if (data.bipDescription !== undefined) changes.bipDescription = data.bipDescription || null

    if (data.partnerEmail !== undefined) {
      if (chart.ownerId !== userId) {
        return NextResponse.json({ error: 'Só quem criou o gráfico pode alterar o cônjuge' }, { status: 403 })
      }

      if (data.partnerEmail === null) {
        changes.partnerId = null
      } else {
        const partner = await CycleChartService.findUserByEmail(data.partnerEmail)
        if (!partner) {
          return NextResponse.json(
            {
              error: 'Ninguém com este e-mail entrou no app ainda. Peça para a pessoa entrar uma vez e tente de novo.',
            },
            { status: 404 },
          )
        }
        if (partner.id === chart.ownerId) {
          return NextResponse.json({ error: 'Informe o e-mail de outra pessoa' }, { status: 400 })
        }

        const partnerChart = await CycleChartService.findForUser(partner.id)
        if (partnerChart && partnerChart.id !== chart.id) {
          return NextResponse.json({ error: 'Esta pessoa já participa de outro gráfico' }, { status: 409 })
        }
        changes.partnerId = partner.id
      }
    }

    const updated = await CycleChartService.update(chart.id, changes)
    if (!updated) {
      return NextResponse.json({ error: 'Gráfico do ciclo não encontrado' }, { status: 404 })
    }

    return NextResponse.json({ chart: await CycleChartService.withMembers(updated, userId) })
  } catch (error) {
    return cycleErrorResponse(
      error,
      'Erro ao atualizar o gráfico do ciclo',
      'Esta pessoa já participa de outro gráfico',
    )
  }
}

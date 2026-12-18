'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'

import { requestJson } from '@/hooks/use-cycle'
import { type PushStatus, usePushSubscription } from '@/hooks/use-push-subscription'

import { routes } from '@/lib/routes'

const statusMessage: Partial<Record<PushStatus, string>> = {
  unsupported: 'Este navegador não recebe notificações do app.',
  install:
    'No iPhone e no iPad, as notificações só funcionam com o app na Tela de Início: toque em Compartilhar, depois em "Adicionar à Tela de Início", e abra o app por lá (iOS 16.4 ou mais novo).',
  'no-worker': 'As notificações ficam disponíveis no app instalado ou aberto pelo endereço publicado.',
  denied: 'As notificações deste app estão bloqueadas. Libere nos ajustes do aparelho ou do navegador e volte aqui.',
}

type Preferences = { plannerDigest: boolean }

const preferencesKey = (endpoint: string) => ['push-preferences', endpoint] as const

function requestPreferences(endpoint: string, plannerDigest?: boolean) {
  return requestJson<Preferences>(routes.api.pushSubscriptions.preferences, {
    method: 'POST',
    body: JSON.stringify({ endpoint, ...(plannerDigest !== undefined ? { plannerDigest } : {}) }),
  })
}

/**
 * Resumo da manhã (8h): quantas tarefas suas são de hoje e quantas estão atrasadas. Vale por
 * aparelho, como o lembrete do Ciclo; a notificação não mostra títulos na tela bloqueada.
 */
export function PlannerDigestCard() {
  const queryClient = useQueryClient()
  const { status, endpoint, enable } = usePushSubscription()
  const message = statusMessage[status]

  const preferences = useQuery({
    queryKey: preferencesKey(endpoint ?? ''),
    queryFn: () => requestPreferences(endpoint as string),
    enabled: status === 'on' && !!endpoint,
  })

  const update = useMutation({
    mutationFn: (plannerDigest: boolean) => requestPreferences(endpoint as string, plannerDigest),
    onSuccess: data => {
      queryClient.setQueryData(preferencesKey(endpoint ?? ''), data)
      toast.success(data.plannerDigest ? 'Resumo da manhã ligado' : 'Resumo da manhã desligado')
    },
    onError: (error: Error) => toast.error(error.message),
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle>Resumo da manhã</CardTitle>
        <CardDescription>
          Às 8h, se houver tarefas suas para hoje ou atrasadas, chega uma notificação como &ldquo;3 para hoje · 1
          atrasada&rdquo;. Ela não mostra o nome das tarefas.
        </CardDescription>
      </CardHeader>

      {(status === 'loading' || message) && (
        <CardContent>
          {status === 'loading' ? (
            <Skeleton className="h-control-md w-48 rounded-full" />
          ) : (
            <Alert tone={status === 'denied' ? 'warning' : 'info'}>
              <AlertDescription>{message}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      )}

      {status === 'on' && (
        <CardContent>
          <div className="flex items-center justify-between gap-4">
            <Label htmlFor="planner-digest">Receber neste aparelho</Label>
            {preferences.isLoading ? (
              <Skeleton className="h-6 w-10 rounded-full" />
            ) : (
              <Switch
                id="planner-digest"
                checked={update.isPending ? update.variables : (preferences.data?.plannerDigest ?? false)}
                disabled={update.isPending || preferences.isError}
                onCheckedChange={checked => update.mutate(checked)}
              />
            )}
          </div>
        </CardContent>
      )}

      {status === 'off' && (
        <CardFooter>
          <Button variant="primary" icon="bell" loading={enable.isPending} onClick={() => enable.mutate()}>
            Ativar notificações neste aparelho
          </Button>
        </CardFooter>
      )}
    </Card>
  )
}

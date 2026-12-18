'use client'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

import { type PushStatus, usePushSubscription } from '@/hooks/use-push-subscription'

const statusMessage: Partial<Record<PushStatus, string>> = {
  unsupported: 'Este navegador não recebe notificações do app.',
  install:
    'No iPhone e no iPad, o lembrete só funciona com o app na Tela de Início: toque em Compartilhar, depois em "Adicionar à Tela de Início", e abra o app por lá (iOS 16.4 ou mais novo).',
  'no-worker': 'As notificações ficam disponíveis no app instalado ou aberto pelo endereço publicado.',
  denied: 'As notificações deste app estão bloqueadas. Libere nos ajustes do aparelho ou do navegador e volte aqui.',
}

/**
 * Lembrete diário às 21h, só quando o dia ainda não tem anotação. Vale por aparelho: cada celular
 * ativa o seu. O texto da notificação é neutro, porque aparece na tela bloqueada.
 */
export function CycleReminderCard() {
  const { status, enable, disable, test } = usePushSubscription()
  const message = statusMessage[status]
  const isBusy = enable.isPending || disable.isPending

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          Lembrete à noite
          {status === 'on' && (
            <Badge tone="success" dot>
              Ativo neste aparelho
            </Badge>
          )}
        </CardTitle>
        <CardDescription>
          Às 21h, se o dia ainda não tiver anotação, chega a notificação &ldquo;Hora da anotação de hoje&rdquo;. Ela não
          mostra nada sobre o ciclo na tela bloqueada.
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
      {(status === 'on' || status === 'off') && (
        <CardFooter className="flex flex-wrap gap-2">
          {status === 'off' ? (
            <Button variant="primary" icon="bell" loading={enable.isPending} onClick={() => enable.mutate()}>
              Ativar neste aparelho
            </Button>
          ) : (
            <>
              <Button variant="outline" loading={test.isPending} disabled={isBusy} onClick={() => test.mutate()}>
                Enviar teste
              </Button>
              <Button
                variant="ghost"
                loading={disable.isPending}
                disabled={test.isPending}
                onClick={() => disable.mutate()}>
                Desativar
              </Button>
            </>
          )}
        </CardFooter>
      )}
    </Card>
  )
}

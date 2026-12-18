import { cn } from '@/lib/utils'

/** Aviso fixo: o app só organiza as observações; a interpretação é do casal com a instrutora. */
export function CycleDisclaimer({ className }: { className?: string }) {
  return (
    <p className={cn('text-muted-foreground m-0 text-xs text-pretty', className)}>
      As regras são sugeridas a partir das suas anotações, sem nenhuma previsão por calendário. Elas não substituem o
      acompanhamento da sua instrutora do Método de Ovulação Billings.
    </p>
  )
}

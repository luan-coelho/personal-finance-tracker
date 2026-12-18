import { ObservationComposerProvider } from '@/components/cycle/observation-composer'

/** Seção Ciclo (Método de Ovulação Billings): todas as telas abrem o mesmo registro do dia. */
export default function CycleLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <ObservationComposerProvider>{children}</ObservationComposerProvider>
}

import { PlannerComposerProvider } from '@/components/planner/planner-composer'

/** Seção Planner: todas as telas abrem o mesmo formulário de tarefa e criam notas do mesmo jeito. */
export default function PlannerLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <PlannerComposerProvider>{children}</PlannerComposerProvider>
}

### Criar container postgres

```shell
docker run -d \
  --name db \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -p 5432:5432 \
  --restart=always \
  postgres
```

### Módulo Ciclo: lembrete diário (Web Push)

O lembrete das 21h (`vercel.json` → `/api/cron/cycle-reminder`) precisa destas variáveis na Vercel e no `.env` local:

| Variável | Valor |
| --- | --- |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | chave pública VAPID |
| `VAPID_PRIVATE_KEY` | chave privada VAPID |
| `VAPID_SUBJECT` | `mailto:` de contato ou URL `https://` do app |
| `CRON_SECRET` | segredo aleatório; a Vercel o envia como `Authorization: Bearer` ao chamar o cron |

Gere o par de chaves uma vez:

```bash
pnpm exec web-push generate-vapid-keys --json
```

Para disparar o lembrete localmente:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/cycle-reminder
```

Em `pnpm dev` o service worker fica desligado, então o push só funciona num build (`pnpm build && pnpm start`) ou no app publicado. No iPhone, só com o app instalado na Tela de Início (iOS 16.4+).

### Módulo Planner: notas, pastas e tarefas por dia

Pastas, notas com editor rico (Tiptap) e imagens, e tarefas com "Fazer em", prazo e repetição. Tudo fica dentro do espaço selecionado; cada pasta, nota ou tarefa é privada (só quem criou vê) ou compartilhada com os membros do espaço.

**Banco.** A migration `0003_add_planner_module` cria as tabelas `planner_*`, a coluna `push_subscriptions.planner_digest` e a extensão `unaccent` (busca sem acentos). Rode `pnpm db:migrate` antes do deploy.

**Imagens.** Ficam num store privado do Vercel Blob e só são servidas por `/api/planner/attachments/{id}`, que confere o acesso à nota:

| Variável | Valor |
| --- | --- |
| `BLOB_READ_WRITE_TOKEN` | token do store (criado ao ligar um Blob store **privado** ao projeto na Vercel) |

Sem essa variável, em `pnpm dev` as imagens vão para `.planner-uploads/` (ignorada pelo git); em produção o envio responde 503.

**Resumo da manhã.** `vercel.json` agenda `/api/cron/planner-digest` às 11h UTC (8h em Brasília). Ele usa as mesmas variáveis de Web Push e o `CRON_SECRET` do Ciclo, e só avisa quem tem tarefas próprias para hoje ou atrasadas ("3 para hoje · 1 atrasada", sem os títulos). Cada aparelho liga ou desliga o resumo em Planner → Ajustes. São dois crons diários: confira se o plano da Vercel comporta.

```bash
curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/planner-digest
```

**Rotina.** Em Planner → Rotina ficam os horários de cada dia da semana; a tela Hoje mostra o item atual e os próximos. É só consulta: nada é marcado como feito. Cada pessoa tem uma rotina por espaço, privada por padrão; compartilhada, os membros veem, mas só o dono altera. A migration `0004_add_planner_routines` cria as tabelas `planner_routines` e `planner_routine_items`: rode `pnpm db:migrate` antes do deploy.

Testes da lógica de datas, repetição e rotina:

```bash
TZ=America/Sao_Paulo pnpm exec tsx --test src/lib/planner/*.test.ts
```

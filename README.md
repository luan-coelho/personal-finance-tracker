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

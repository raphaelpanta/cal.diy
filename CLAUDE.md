# CLAUDE.md — cal.diy

## O produto
O cal.diy é a edição comunitária do Cal.com, 100% MIT, feita para self-hosting. É um app de agendamento: você publica um link (`/{usuario}/{evento}`) e outras pessoas reservam horários livres na sua agenda. Os recursos enterprise (Teams, Organizations, Insights, Workflows, SSO) foram removidos e não há license key (`README.md`, seção "About Cal.diy"). Stack: Next.js, tRPC, React, Tailwind, Prisma/Postgres, num monorepo Yarn + Turborepo (`turbo.json`).

## Mapa do monorepo
| Pasta | Papel |
|---|---|
| `apps/web` | App Next.js principal: UI e API routes. App Router em `app/`, rotas legadas em `pages/`, telas em `modules/` |
| `packages/features` | Lógica de domínio por recurso (bookings, availability, calendars, webhooks, `di/`…) |
| `packages/trpc` | Servidor tRPC (`server/routers/_app.ts`, `viewer/`, `publicViewer/`…) |
| `packages/prisma` | `schema.prisma`, migrations, seed e o Postgres via docker-compose |
| `packages/app-store` | Cerca de 150 integrações (calendários, vídeo, pagamentos) |
| `packages/lib`, `ui`, `emails`, `i18n` | Utilitários, componentes, templates de e-mail, traduções |
| `apps/api/v2`, `packages/platform`, `packages/embeds`, `apps/docs` | API pública v2 (NestJS), atoms, embeds e docs |

## Fluxo central: do link público à reserva

```
/{user}/{type}  ──►  Booker (UI)  ──tRPC──►  getSchedule ──► AvailableSlotsService ──► slots livres
                         │
                         └─POST /api/book/event──► RegularBookingService ──► Prisma (Booking)
                                                          │
                                                          └─► EventManager ──► Calendário/vídeo (app-store)
                                                                            ├─► E-mails/SMS
                                                                            └─► Webhooks
```

1. **Página pública:** `apps/web/app/(booking-page-wrapper)/[user]/[type]/page.tsx` carrega os dados em `apps/web/server/lib/[user]/[type]/getServerSideProps.ts` e renderiza `apps/web/modules/users/views/users-type-public-view.tsx`.
2. **Booker (UI de reserva):** `packages/features/bookings/Booker/`. Estado em `BookerStoreProvider.tsx`; estrutura explicada no `README.md` da pasta.
3. **Horários disponíveis:** tRPC `viewer.slots.getSchedule` → `packages/trpc/server/routers/viewer/slots/getSchedule.handler.ts` → `getAvailableSlotsService()` (`packages/features/di/containers/AvailableSlots.ts`) → classe `AvailableSlotsService` (`slots/util.ts`). Disponibilidade do usuário: `packages/features/availability/lib/getUserAvailability.ts`.
4. **Envio da reserva (client):** `packages/features/bookings/lib/create-booking.ts` faz POST em `/api/book/event`. Recorrentes: `create-recurring-booking.ts`.
5. **API route:** `apps/web/pages/api/book/event.ts` aplica rate limit, bot detection e turnstile, depois chama `getRegularBookingService()` (`packages/features/bookings/di/RegularBookingService.container.ts`).
6. **Regras de negócio:** `packages/features/bookings/lib/service/RegularBookingService.ts`, usando os passos de `handleNewBooking/` (`getEventType.ts`, `loadAndValidateUsers.ts`, `ensureAvailableUsers.ts`, `checkBookingAndDurationLimits.ts`, `createBooking.ts`).
7. **Efeitos colaterais:**
   - Calendário e vídeo: `packages/features/bookings/lib/EventManager.ts`, via `packages/features/calendars/lib/CalendarManager.ts` e `packages/app-store/_utils/getCalendar.ts`.
   - E-mails e SMS: `BookingEmailSmsHandler.ts`, templates em `packages/emails`.
   - Webhooks: `handleWebhookTrigger`.
8. **Persistência:** modelos `Booking`, `EventType`, `User`, `Schedule`, `Credential` em `packages/prisma/schema.prisma`.

Cancelamento: `packages/features/bookings/lib/handleCancelBooking.ts`, exposto pela rota `apps/web/app/api/cancel`.

## Onde está o código relevante
- **Tela de reserva:** `packages/features/bookings/Booker/`
- **Disponibilidade e slots:** `packages/features/availability/lib/` e `packages/trpc/server/routers/viewer/slots/`
- **Validação/criação da reserva:** `packages/features/bookings/lib/handleNewBooking/` e `service/RegularBookingService.ts`
- **Nova rota tRPC:** crie `x.schema.ts` (zod) e `x.handler.ts` e registre no `_router.tsx` da pasta. Roteador raiz: `packages/trpc/server/routers/_app.ts`.
- **Confirmar, editar ou listar reservas:** `packages/trpc/server/routers/viewer/bookings/*.handler.ts`
- **Schema do banco:** `packages/prisma/schema.prisma`; migrations em `packages/prisma/migrations/`.
- **DI:** `packages/features/di/` e `packages/features/*/di/`.

## Convenções
- `CONTRIBUTING.md`: nomes `*Repository.ts` / `*Service.ts` (repositórios no padrão `Prisma<Entity>Repository.ts`) e tamanho de PR.
- Specs novas seguem `SPEC-WORKFLOW.md` e ficam em `specs/` (exemplo: `specs/cancellation-reason-requirement`).
- Permissões: `PERMISSIONS.md`.

## Como executar
Pré-requisitos: Node (`nvm use`), Yarn e Docker. Copie `.env.example` para `.env` e preencha `NEXTAUTH_SECRET` (`openssl rand -base64 32`) e `CALENDSO_ENCRYPTION_KEY` (`openssl rand -base64 24`).

```bash
yarn            # instala dependências
yarn dx         # sobe Postgres, aplica migrations e roda o seed (usuários de teste no console)
yarn dev        # app em http://localhost:3000
yarn db-studio  # Prisma Studio
```

Banco: `yarn workspace @calcom/prisma db-migrate`, `yarn workspace @calcom/prisma db-reset`.

## Como testar
```bash
yarn test                                   # unit (Vitest, TZ=UTC; config em vitest.workspace.ts)
yarn test <caminho/do/arquivo.test.ts>      # um arquivo só
VITEST_MODE=integration yarn test           # *.integration-test.ts (precisa do banco)
VITEST_MODE=timezone TZ=... yarn test       # *.timezone.test.ts
yarn test-e2e                               # Playwright (apps/web/playwright/); exige NEXTAUTH_URL=http://localhost:3000
```

Na primeira vez do E2E: `npx playwright install`. Antes de abrir PR: `yarn type-check` e `yarn lint`.
Bons exemplos de testes de reserva: `packages/features/bookings/lib/handleNewBooking/test/`.

## Leitura recomendada
- `packages/features/bookings/README.md` e `packages/features/bookings/Booker/README.md`
- Skill `/onboarding` (`.claude/skills/onboarding/`) para explicações detalhadas de recursos específicos.

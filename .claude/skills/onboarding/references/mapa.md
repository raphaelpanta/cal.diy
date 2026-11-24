commit-base: 121100ef08ecbed46db9d1797b602ed33ebc6109

# Mapa do cal.diy

## Produto
Cal.diy é a edição comunitária, 100% MIT, do Cal.com, feita para self-hosting. Os recursos enterprise (Teams, Organizations, Insights, Workflows, SSO) foram removidos e não há license key (`README.md`, seção "About Cal.diy"). Stack: Next.js, tRPC, React, Tailwind, Prisma/Postgres e monorepo Yarn + Turborepo (`turbo.json`).

## Monorepo
| Pasta | Papel |
|---|---|
| `apps/web` | App Next.js principal (UI + API routes). App Router em `app/`, legado em `pages/`, telas em `modules/` |
| `apps/api/v2` | API pública v2 (NestJS) — *de passagem* |
| `apps/docs` | Documentação — *de passagem* |
| `packages/features` | Lógica de domínio por recurso (bookings, availability, eventtypes, calendars, webhooks, di…) |
| `packages/trpc` | Servidor tRPC: `server/routers/_app.ts`, `viewer/`, `publicViewer/`, `loggedInViewer/` |
| `packages/prisma` | `schema.prisma`, `migrations/`, seed, `docker-compose.yml` do Postgres |
| `packages/app-store` | ~150 integrações (calendários, vídeo, pagamentos); `_utils/getCalendar.ts` — *de passagem* |
| `packages/lib`, `ui`, `coss-ui`, `emails`, `i18n`, `dayjs` | Utilitários, componentes, templates de e-mail, traduções |
| `packages/platform`, `packages/embeds` | Atoms (componentes reutilizáveis) e embeds — *de passagem* |

## Fluxo central: do link público à reserva
1. **Página pública**: `apps/web/app/(booking-page-wrapper)/[user]/[type]/page.tsx` (`/{user}/{event}`), que renderiza o Booker em `apps/web/modules/...`.
2. **Booker (UI)**: `packages/features/bookings/Booker/` (store em `BookerStoreProvider.tsx`, componentes, hooks e `README.md`).
3. **Slots disponíveis**: tRPC `viewer.slots.getSchedule` → `packages/trpc/server/routers/viewer/slots/getSchedule.handler.ts` → `getAvailableSlotsService()` (`packages/features/di/containers/AvailableSlots.ts`) → classe `AvailableSlotsService` em `packages/trpc/server/routers/viewer/slots/util.ts`. Para disponibilidade do usuário, veja `packages/features/availability/lib/getUserAvailability.ts`. Para reservar um slot temporariamente, veja `slots/reserveSlot.handler.ts`.
4. **Criar reserva (client)**: `packages/features/bookings/lib/create-booking.ts` faz POST em `/api/book/event`. Reservas recorrentes passam por `create-recurring-booking.ts` → `/api/book/recurring-event`.
5. **API route**: `apps/web/pages/api/book/event.ts` cuida de rate limit, bot detection e turnstile, e depois chama `getRegularBookingService()` (`packages/features/bookings/di/RegularBookingService.container.ts`).
6. **Serviço de reserva**: `packages/features/bookings/lib/service/RegularBookingService.ts`, que usa os passos em `packages/features/bookings/lib/handleNewBooking/` (`getEventType.ts`, `loadAndValidateUsers.ts`, `ensureAvailableUsers.ts`, `checkBookingAndDurationLimits.ts`, `createBooking.ts`…).
7. **Efeitos colaterais**: `packages/features/bookings/lib/EventManager.ts` cria o evento no calendário e o link de vídeo via `packages/features/calendars/lib/CalendarManager.ts` e `packages/app-store/_utils/getCalendar.ts`. E-mails/SMS ficam em `BookingEmailSmsHandler.ts` (templates em `packages/emails`) e webhooks em `handleWebhookTrigger`.
8. **Persistência**: Prisma (`packages/prisma/schema.prisma`, modelos `Booking`, `EventType`, `User`, `Schedule`, `Credential`…). Para repositórios, siga o padrão `Prisma<Entity>Repository.ts` (veja `CONTRIBUTING.md`).

Outras operações sobre reservas: cancelamento em `packages/features/bookings/lib/handleCancelBooking.ts` (rota `apps/web/app/api/cancel`); confirmação, edição e listagem em `packages/trpc/server/routers/viewer/bookings/*.handler.ts`.

## Padrões tRPC
Cada procedure tem `x.schema.ts` (zod) e `x.handler.ts`, registrados em `_router.tsx` da pasta. O roteador raiz fica em `packages/trpc/server/routers/_app.ts` e o endpoint HTTP em `apps/web/pages/api/trpc/`. A DI (containers/modules) fica em `packages/features/di/` e em `packages/features/*/di/`.

## Executar (root `package.json` e `packages/prisma/package.json`)
Pré-requisitos: Node (`nvm use`), Yarn e Docker. Copie `.env.example` para `.env` e preencha `NEXTAUTH_SECRET` (`openssl rand -base64 32`) e `CALENDSO_ENCRYPTION_KEY` (`openssl rand -base64 24`).
- `yarn`: instala as dependências
- `yarn dx`: sobe o Postgres (docker compose), aplica as migrations e roda o seed com usuários de teste (as credenciais aparecem no console)
- `yarn dev`: sobe o `@calcom/web` em http://localhost:3000
- Banco: `yarn db-studio`, `yarn workspace @calcom/prisma db-migrate`, `yarn workspace @calcom/prisma db-reset`
- `yarn build`, `yarn type-check`, `yarn lint`

## Testar
- Unit (Vitest, config em `vitest.workspace.ts`): `yarn test` (com TZ=UTC); um arquivo específico: `yarn test packages/features/bookings/lib/handleNewBooking/test/fresh-booking.test.ts`; UI: `yarn test:ui`
- Integração: arquivos `*.integration-test.ts` com `VITEST_MODE=integration yarn test` (precisa de banco)
- Timezone: `*.timezone.test.ts` com `VITEST_MODE=timezone TZ=... yarn test`
- E2E (Playwright, `playwright.config.ts`, testes em `apps/web/playwright/`): `yarn test-e2e` (faz o seed e depois o `yarn e2e`). Exige `NEXTAUTH_URL=http://localhost:3000`. Na primeira vez, rode `npx playwright install`. O relatório abre com `yarn playwright show-report test-results/reports/playwright-html-report`.
- Bons exemplos de teste de reserva ficam em `packages/features/bookings/lib/handleNewBooking/test/`.

# Suit UP Ghana

Ecommerce and services platform for Suit UP Ghana, a suit shop in Dansoman, Accra (ready-to-wear suits, bespoke tailoring, alterations): storefront with service bookings, admin dashboard and shop POS sharing one Postgres database and one stock count.

## Read first
- `docs/README.md` indexes the specs (PRD, technical requirements, app flow, design brief, backend schema, implementation plan). They are the source of truth. If code and docs disagree, ask before changing either.
- Work phase by phase from `docs/06-implementation-plan.md`. Write a detailed plan per phase in `docs/plans/phase-N.md` before coding, and stop for approval.
- Items marked (TBC) wait on the owner. Build them configurable with seed data flagged `placeholder`; never invent the answer.

## Layout
- `apps/web`: storefront + booking (`suitupgh.com`, TBC), Next.js App Router
- `apps/admin`: admin + POS PWA (`admin.suitupgh.com`)
- `packages/core`: ALL business logic (inventory, pricing, looks, orders, payments, appointments, jobs, measurements, RBAC, audit). Framework-free, no Next.js imports.
- `packages/db`: Drizzle schema + migrations. `packages/auth`, `packages/ui`, `packages/notifications`, `packages/payments`, `packages/validation`, `packages/config`.

## Non-negotiable rules
- Route handlers/server actions are thin: authenticate → authorize → validate (Zod) → call `packages/core` → return.
- Every sensitive core function takes an `actor` and calls `assertCan(actor, permission)`. Never rely on hiding UI.
- Staff never receive financial aggregates (revenue, services income, cost, lifetime spend). Omit them in the query, not the component.
- Money is integer pesewas. Prices, service prices, deposits, balances and totals are computed on the server only.
- Stock changes only through `core/inventory`, inside transactions, with an `inventory_movements` row. Appointment slots only through the guarded booking in `core/appointments`.
- Every important mutation writes an audit entry via `core/audit` (append-only, hash chained).
- An order or job payment is `paid` only after a verified Paystack webhook/verify with matching amount, currency and reference.
- Measurements and reference photos are personal data: private Blob store, signed URLs, never logged or sent to analytics.
- Nothing with history is deleted; archive it.
- No invented testimonials, ratings, metrics or reviews anywhere, including seed data. Placeholder prices, hours and policies never go live.

## Database
- Neon Postgres, Frankfurt, created through the Vercel Marketplace by the developer. Apps use the pooled URL; migrations use the direct URL. Use the WebSocket `Pool`/`node-postgres` for transactions. Never ask for or print connection strings; they live in `.env.local` (from `vercel env pull`).

## Commands
- `pnpm dev` (web :3000, admin :3001) · `pnpm build` · `pnpm lint` · `pnpm typecheck` · `pnpm format:check`
- `pnpm test` (Vitest, real Postgres) · `pnpm test:e2e` (Playwright, both apps)
- `pnpm db:start` / `pnpm db:stop` / `pnpm db:status` (local Postgres 18 on 127.0.0.1:5433) · `pnpm db:generate` · `pnpm db:migrate` · `pnpm db:check` · `pnpm db:seed`

## Design
- Follow `docs/04-design-brief.md` ("Cut": ivory, ink, one oxblood signal; Bodoni Moda + Hanken Grotesk). Not yet signed off by the owner: confirm before Phase 4. For storefront pages use `/hallmark` as a custom direction; the brief wins on colour/type/voice, Hallmark's Floor wins on accessibility and anti-slop rules.

## Testing
- Core logic is test-first against a real Postgres. Concurrency tests are required for stock and appointment slots.
- Every P0 flow has a Playwright E2E. Paystack runs in test mode only outside production.

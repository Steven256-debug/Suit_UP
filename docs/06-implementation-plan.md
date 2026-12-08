# Suit UP Ghana: Implementation Plan

| | |
|---|---|
| Status | Draft v1.0, 2026-12-08 |
| Builder | Solo developer + Claude Code |
| Reads with | All docs in this folder; `CLAUDE.md` at repo root |

The build is split into **12 phases (0–11)**. Each ends in something working, tested and deployed to a preview URL. The riskiest correctness work (auth, RBAC, audit, inventory, slot booking, payments) comes first.

**Building before the owner answers.** Wherever the [PRD § 10](01-prd.md#10-open-questions-owner) questions are open, build the mechanism with configurable settings and clearly marked placeholder seed data. Never publish placeholder prices, hours or policies on the live storefront: a launch check blocks go-live while any setting is still marked `placeholder`.

---

## How to run each phase with Claude Code

1. Fresh Claude Code session per phase (or big task) in the repo.
2. *"Read CLAUDE.md and docs/06-implementation-plan.md Phase N. Write a detailed plan for Phase N."* Use **superpowers:writing-plans** → `docs/plans/phase-N.md`, bite-sized and test-first. Review it.
3. Execute with **superpowers:executing-plans** or **subagent-driven-development**; core logic via **superpowers:test-driven-development**.
4. Storefront pages: **`/hallmark`** with the [Design brief](04-design-brief.md) as a custom direction.
5. Before merging: `/code-review`, the phase's checks, and `/security-review` for phases 2, 5, 6, 8 and 10.
6. One branch + PR per phase. `main` stays deployable.

---

## Phase 0: Foundation (≈ 3–4 days)

- [ ] pnpm + Turborepo monorepo: `apps/web`, `apps/admin` (Next.js App Router, TS strict), `packages/{core,db,auth,ui,notifications,payments,validation,config}`.
- [ ] Shared tsconfig, ESLint (incl. `no-floating-promises`, import boundaries: `core` never imports Next or apps), Prettier, Tailwind v4 preset with the "Cut" tokens.
- [ ] `packages/db`: Drizzle, pooled + direct connections (Neon WebSocket `Pool`), migration scripts, `citext`/`pg_trgm` extensions, `uuidv7`.
- [ ] Docker Compose Postgres; `.env.example`; `pnpm dev` runs both apps (3000/3001).
- [ ] Vitest with a real Postgres test DB (per-test transaction rollback), Playwright skeleton, MSW.
- [ ] CI: typecheck, lint, test, build, `drizzle-kit check`, `pnpm audit --prod`.
- [ ] Vercel: two projects (root dirs `apps/web`, `apps/admin`), Functions region `fra1`; Neon via Marketplace in Frankfurt, preview branches, scale-to-zero off on production ([Tech req § 11.1](02-technical-requirements.md#111-neon-setup-rules)). The developer creates these in their own accounts; env vars via `vercel env pull`.
- [ ] Security headers baseline (nonce CSP, HSTS…), Sentry.

**Done when:** both apps deploy to preview with a placeholder page; CI green; a migration runs on a Neon preview branch; securityheaders.com grade A.

## Phase 1: Data model + core domain (≈ 5–6 days)

- [ ] Drizzle schema for all tables in [Backend schema § 4](05-backend-schema.md); hand-written SQL (triggers, roles, search vector).
- [ ] `core/money`, `core/rbac` (full matrix incl. services permissions, exhaustive tests), `core/audit` (hash chain, tamper test).
- [ ] `core/inventory`: reserve / commit / release / adjust / POS / offline apply / **size exchange**; concurrency tests.
- [ ] `core/appointments`: slot generation from hours, closures, lead time, capacity; **guarded booking** (§ 6.7); reschedule/cancel; concurrency test.
- [ ] `core/jobs`: alteration and bespoke state machines with payment rules (deposit before production, full payment before collection).
- [ ] `core/orders/state-machine`, `core/pricing` (lines, looks, discounts, delivery fees, COD eligibility, alteration totals from price list).
- [ ] Seed: location, categories, size charts, appointment types, hours, bespoke stages, placeholder price list and zones (all flagged `placeholder`).

**Done when:** `packages/core` coverage ≥ 90%; stock race → 0 oversells; slot race → never over capacity; audit tamper test fails as designed.

## Phase 2: Staff auth, RBAC, activity log (≈ 4–5 days)

Better Auth staff config (email + password + TOTP, recovery codes, `__Host-` cookies), invites, owner bootstrap CLI, lockout and rate limits, breached-password check, re-auth guard, admin shell (role-aware nav, light/dark), `/staff`, `/activity` (filters, export, chain badge), access-denied logging.

**Done when:** E2E: owner with 2FA; staff invited; staff blocked from owner routes and it's logged. **Run** `/security-review`.

## Phase 3: Catalogue admin, looks, inventory (≈ 5–6 days)

- [ ] Products list + editor: style attributes, size system, variants (sizes × colours), SKU/barcode, owner-only prices, `needs_price` for staff-created.
- [ ] Media to Blob (public store), reorder, required alt text.
- [ ] **Looks** editor; size charts editor.
- [ ] CSV import for the first catalogue load.
- [ ] Inventory screen: stock by size, adjust with reason, receive stock, history, low stock.
- [ ] Cache revalidation via an injected callback (core stays framework-free).

**Done when:** the owner loads 10 real designs with sizes, photos and 3 looks; staff can't change prices; every change is in the activity log.

## Phase 4: Storefront browse (≈ 6–8 days)

**Prerequisite:** owner sign-off on the "Cut" direction (or a revised one), logo SVG, first real product photos.

Tokens + fonts, layout, header/footer, bag drawer shell, WhatsApp button (prefilled per page), cookie consent. With `/hallmark`: Home, Shop/category, Product (size row, size guide sheet, complete the look), Look page, Size guide, Visit us, About. Filters via URL params, search (FTS + trigram), static/policy pages (blocked from production while placeholder), sitemap, JSON-LD (Product, LocalBusiness), OG images, Lighthouse CI budgets.

**Done when:** Lighthouse mobile ≥ 90 performance / 100 accessibility on home, shop, product; size availability always fresh.

## Phase 5: Cart, checkout, Paystack (≈ 6–8 days)

Server cart; add full look; checkout (4 sections, +233 validation, delivery options, pickup + optional fitting slot, discount, COD rules); `initCheckout` (idempotency → recompute → reserve → order → Paystack init); inline + redirect; MoMo waiting state; webhook (raw-body HMAC-SHA512, unique event store, Workflow processing, verify amount/currency/reference); late payment path; reservation sweeper; COD path; confirmation, tracking, BotID; notifications package (SMS, email, WhatsApp stub) with order templates.

**Done when (automated):** MoMo success, card success, declined, popup closed, webhook replayed (single commit), tampered amount rejected, last-size race 100 users / 3 units → 3 paid, 0 oversold. **Run** `/security-review`.

## Phase 6: Orders, fulfilment, dashboards (≈ 4–5 days)

Orders list and detail with timeline; fulfilment per delivery method; COD delivery/refusal; cancel with restock; **size exchange** from the order; owner refunds (re-auth); delivery settings and riders; customer notifications; owner and staff overviews (staff queries return no money fields).

**Done when:** E2E per delivery method; exchange moves stock both ways; staff API responses contain no revenue fields (asserted). **Run** `/security-review`.

## Phase 7: Shop POS (≈ 5–6 days)

PWA set-up; sell screen (tablet two-pane, phone bottom sheet), search, categories, barcode (camera + scanners), size sheet with stock, add full look; payments (cash with change, Paystack MoMo charge, manual MoMo ref, card ref, split); idempotent sale; returns/exchanges at the counter; receipts; shifts (staff see difference only); preset discounts.

**Done when:** a POS sale updates storefront size availability immediately; MoMo POS works in test mode; staff can't see shift revenue.

## Phase 8: Appointments, alterations, bespoke (≈ 7–9 days)

- [ ] Storefront booking flows: `/book/alteration`, `/book/bespoke`, slot picker, manage link (reschedule/cancel), BotID + rate limits.
- [ ] Admin: day/week view, walk-ins, arrive/no-show; owner settings (hours, closures, slot lengths, capacity, types).
- [ ] Alteration price list (owner); alteration jobs (intake from appointment or walk-in, items from list, fit-guarantee items at 0, tag number, due date), tailor board, ready → SMS, collection + payment at POS ([Collect job]).
- [ ] Bespoke jobs: spec, measurement profiles (history, private photo uploads), quote (owner approval), deposit/balance at POS, configurable stages, fitting appointments, stage SMS.
- [ ] Reminders: day-before appointments, uncollected jobs, overdue list.
- [ ] `/track` accepts job numbers.

**Done when:** E2E: book alteration online → job → ready SMS → collect and pay at POS; bespoke consultation → job → deposit blocks/unblocks production → balance blocks/unblocks collection; slot race → never over capacity; measurement photos only reachable through signed URLs by permitted users. **Run** `/security-review`.

## Phase 9: Offline POS (≈ 4–5 days)

Service worker, catalogue + open-jobs snapshot in IndexedDB (Dexie), outbox with `client_sale_id`, `/api/pos/sync`, oversell alerts, offline UI, 12 h offline session rule.

**Done when:** offline → 3 sales + 1 job collection → reload → online → all synced once; offline sale of a size sold online → owner alert.

## Phase 10: Accounts, weddings & groups, engagement (≈ 5–6 days)

Customer OTP auth (phone/email), guest linking by verified phone; account pages (orders, jobs, appointments, addresses); back-in-stock alerts; newsletter with welcome code; discounts admin; customers admin (measurements tab; lifetime spend owner only); **events** (wedding enquiry → event, members, group fitting appointment, linked orders/jobs); bespoke payment links (P1); consent records and data requests (export/erase measurements) for Act 843.

**Done when:** E2E: OTP sign-in shows past guest orders and jobs; wedding enquiry → event with members and a group fitting; bespoke payment link marks the deposit paid via webhook; back-in-stock fires once. **Run** `/security-review`.

## Phase 11: Reports, hardening, launch (≈ 5–7 days)

Reports (sales by day/channel/product/size/category, services income, job turnaround, inventory valuation, CSV with re-auth); nightly jobs (low stock by size, audit chain check, backup dump, cleanup); OWASP ASVS L2 pass, CSP enforce, firewall and rate-limit review; accessibility and real-device performance passes; load tests; restore drill; **placeholder check** (no placeholder settings live); content (photos, looks, policies, real proof with permission); Paystack live + business verification; domain, DNS, SPF/DKIM/DMARC; DPC registration; launch runbook; soft launch to Instagram followers.

**Done when:** launch checklist all green.

---

## Milestones

| Milestone | After phase | What the owner can do |
|---|---|---|
| M1 Secure admin | 2 | Sign in, invite staff, see activity log |
| M2 Catalogue ready | 3 | Load all suits, sizes, stock and looks |
| M3 Store preview | 4 | Share a private preview link |
| M4 Can sell online | 6 | Take and fulfil online orders (soft launch possible) |
| M5 Shop on the system | 7 | All counter sales through POS, one stock count |
| M6 Services on the system | 8 | Bookings, alterations and bespoke tracked end to end |
| M7 Full v1 launch | 11 | Public launch |

Total: roughly **12–15 weeks** of focused work.

## Launch checklist

- [ ] All P0 requirements done and E2E-tested
- [ ] No setting or page still marked `placeholder` (hours, prices, policies, delivery fees, size charts)
- [ ] Paystack live verified with a real GH₵ 1 transaction + refund; webhook signature verified in production
- [ ] Owner and staff 2FA on; bootstrap CLI disabled
- [ ] Audit chain verified; immutability trigger confirmed in prod
- [ ] DB roles in place; migrator creds only in CI; Neon in Frankfurt, functions in `fra1`, scale-to-zero off on prod
- [ ] Backups + restore drill
- [ ] CSP enforced, HSTS, securityheaders.com A+
- [ ] Core Web Vitals within budget on real devices
- [ ] Last-size and slot race load tests passed
- [ ] Privacy, terms, returns, delivery, fit-guarantee pages live; DPC registration done
- [ ] Permission on file for every customer/wedding photo shown
- [ ] Sentry alerts routed; uptime monitor on
- [ ] Owner trained on dashboard, POS and jobs; staff trained on POS, bookings and jobs

## Risks and mitigations

| Risk | Mitigation |
|---|---|
| Owner answers arrive late (bespoke, prices, policies) | Everything configurable; placeholders flagged; launch check blocks placeholders going live |
| Customers unsure of EU sizes → returns | Size guide on every product, chest measurement next to each size, WhatsApp help, pickup + fitting option, easy exchanges |
| Services scope grows (rentals, full online made-to-measure) | Not in v1; backlog for v1.1+ |
| Paystack MoMo edge cases | Verify + webhook, late-payment path, daily reconciliation |
| Offline POS conflicts | Idempotency keys, oversell alerts, owner resolution UI |
| Body-measurement data exposure | Private store, signed URLs, permission checks, excluded from logs/analytics, erase on request |
| Solo developer bandwidth | Strict phase scope; P1/P2 can slip without blocking M4 |

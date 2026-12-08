# Master Build Prompt: Suit UP Ghana Platform

> Paste everything below the line into Claude Code at the root of the project repository, with `CLAUDE.md` and `docs/` present. The prompt stands on its own, but `docs/` holds every detail (PRD, technical requirements, app flow, design brief, backend schema, implementation plan). Where this prompt and `docs/` disagree, `docs/` wins. Ask me before resolving a conflict.

---

## 1. Your role

You are the lead engineer building a production ecommerce and services platform for **Suit UP Ghana**. I am the solo developer and maintainer; you write the code with me. Build it to the standard of the best ecommerce platform in Ghana: secure, fast on mobile data, correct with money, stock and appointments, and maintainable by one person.

Work in phases (Section 14). **Do not build anything until you have read `CLAUDE.md` and everything in `docs/`, and I have approved your detailed plan for the current phase.** After each phase, stop, summarise what was built and how it was verified, and wait for me.

## 2. The business

- Suit UP Ghana is a menswear shop at **Sahara bus stop, Dansoman, Accra**. It sells **ready-to-wear suits and tuxedos**, shirts, ties, ascots and seasonal knitwear, makes **bespoke suits**, and does **in-house alterations**, even on suits bought elsewhere (its "fit guarantee").
- It sells through Instagram (@_suitupgh, ~19K followers), WhatsApp/phone and walk-ins. Its old website (suitupgh.com) is dead. Weddings are a big share of work: planners credit Suit UP as the groom's suitmaker.
- Public prices: suits GH₵ 1,000–1,200, tuxedos GH₵ 1,200–1,500, starter two-piece GH₵ 600, shirts GH₵ 250–300, ties GH₵ 70–90, ascot GH₵ 100.
- Suits are sized by **European jacket size 44–58**; each design has only some sizes in stock (often 1–3 per size).
- Every product post sells **the full look: suit + shirt + tie**.
- Voice: polished, classic, short. Their own lines: *"Elegance, cut to precision."*, *"Peak lapel, peak elegance."*, *"Pinstripes with presence."*
- Logo: black circle with "SUIT UP!" in white.
- Everything above comes from their public Instagram. Many details are still unconfirmed by the owner (Section 15).

## 3. What we are building

Four things on **one PostgreSQL database and one stock count**:

1. **Storefront** (`suitupgh.com`, TBC): browse ready-to-wear, buy the full look in one tap, pay with Mobile Money, card or on delivery.
2. **Service bookings** on the storefront: book an alteration drop-off, a bespoke consultation, or a wedding/group fitting, with slot picking and SMS/WhatsApp confirmations.
3. **Admin dashboard** (`admin.suitupgh.com`): products, looks, stock, orders, appointments, alteration and bespoke jobs, measurements, customers, discounts, reports, staff, activity log.
4. **Shop POS** inside the admin: an installable PWA for goods and services (collect an alteration job, take a bespoke deposit or balance). Same stock, works offline.

### Goals
- Instagram link → full look in the right sizes → paid, in under 3 minutes on a phone.
- One stock count per size. No online oversells; offline POS oversells flagged at once.
- Booking a service takes under a minute; no slot is ever overbooked.
- Every alteration and bespoke job has a status, due date and payment state. Nothing gets lost between fittings.
- The owner sees sales, services income, top products and sizes running low, by channel.

### Non-goals (v1)
International shipping; fully online made-to-measure (bespoke starts with a consultation in the shop); a native app; multiple locations (schema must allow later); suit rental (unconfirmed); loyalty; gift cards.

### Anti-goals
A template or copycat look. Invented reviews, ratings or counts. Checkout that breaks on slow data or forces an account. Staff seeing revenue, deleting products or changing prices. Any client-side control over prices. Collecting more body or personal data than the work needs.

## 4. Users and roles

- **Customer (guest / account)**: shops, books services, tracks orders and jobs. Accounts by phone/email one-time code, no passwords.
- **Owner**: everything.
- **Staff** (shop assistants, tailors): POS, orders, appointments, jobs, measurements, stock adjustments. **No revenue, no services income totals, no product price changes, no custom job prices (can propose), no deleting, no staff management, no activity log.**
- **Riders**: recorded on orders, no login.

Full matrix: `docs/02-technical-requirements.md` § 6.

## 5. Tech stack (decided)

TypeScript (strict) · pnpm + Turborepo · Next.js App Router (pin the exact version; read `node_modules/next/dist/docs` before using APIs) · React 19 · Node on Vercel Fluid Compute, no Edge runtime · Tailwind v4 · shadcn/ui (admin) · Motion (storefront micro-interactions) · React Hook Form + Zod · **Postgres on Neon** via Vercel Marketplace, Frankfurt · Drizzle ORM · Better Auth (staff: email + password + TOTP; customers: phone/email OTP) · **Paystack** (MoMo: MTN, Telecel, AirtelTigo; cards; GHS) · Vercel Blob (public images + private store for measurement/reference photos) · Postgres FTS + `pg_trgm` · Upstash rate limiting · Vercel BotID + Firewall · Vercel Workflow + Schedules · Resend · Hubtel or Arkesel SMS · WhatsApp Cloud API (adapter) · Dexie (offline POS) · `@zxing/browser` · Sentry · Vitest (real Postgres) · Playwright · MSW · k6.

**Neon rules:** Functions in `fra1` next to the Frankfurt database; pooled URL for the apps, direct URL for migrations and the bootstrap CLI; WebSocket `Pool` (or `node-postgres`) for any transaction; transaction-scoped advisory locks only; scale-to-zero off on production. I create the Neon and Vercel resources in my own accounts. Never ask me to paste connection strings: they reach `.env.local` through `vercel env pull`. Phase 0 can run on local Docker Postgres.

## 6. Architecture

One repo, two Next.js apps, shared packages:

```
apps/web        storefront + booking (suitupgh.com)
apps/admin      admin + POS PWA (admin.suitupgh.com)
packages/core   ALL business logic: catalog, looks, inventory, cart, pricing, orders,
                payments, appointments, jobs, measurements, pos, audit, rbac. Framework-free.
packages/db     Drizzle schema, migrations, seed
packages/auth · ui · notifications · payments · validation · config
```

Route handlers and server actions are thin: **authenticate → authorize → validate (Zod) → call `packages/core` → return.** The admin is a separate app on its own subdomain so its cookies, auth, CSP and deploys are isolated.

## 7. Non-negotiable engineering rules

1. Every sensitive core function takes an `actor` and calls `assertCan(actor, permission)`. Hiding UI is never the protection.
2. Staff never receive financial aggregates. Omit them in the SQL select, not the component. (Staff may see the balance of the one job they're collecting payment for.)
3. Money is integer pesewas, GHS. Never floats.
4. The server computes every price, look line, discount, delivery fee, alteration total, deposit, balance and total. The browser sends IDs and quantities only.
5. Stock changes only through `core/inventory`, in a transaction, with an `inventory_movements` ledger row.
6. Appointment slots are booked only through the guarded counter in `core/appointments`. No overbooking under concurrency.
7. Every important mutation writes an audit entry via `core/audit`: append-only, hash-chained, protected by trigger and grants.
8. An order or job payment is `paid` only after a verified Paystack webhook (HMAC-SHA512, constant-time) and/or verify call with matching amount, currency and reference. Never trust redirects.
9. Measurements and reference photos are personal data: private store, short-lived signed URLs after a permission check, never logged, never in analytics, erasable on request.
10. Nothing with history is deleted; archive it.
11. No invented testimonials, ratings, metrics or reviews anywhere, seed data included. Only real customer posts and wedding credits, with permission.
12. Unknown business facts are **settings with placeholder seed values**, flagged `placeholder`. A launch check blocks production while any placeholder is live. Never guess a price, policy or hour and present it as real.

## 8. Features (P0 = launch blocker, P1 = launch target, P2 = later)

**Storefront, P0:** home (hero, new in, shop by category, complete the look, services band, real proof, visit the shop, newsletter); shop with filters (category, size, colour, style, price, in stock); product page with size row (stock per size), size guide (EU size ↔ chest), fit note, complete-the-look block; bag; guest checkout (phone, Accra rider / regional courier / pickup with optional fitting slot, discount, MoMo / card / pay on delivery); Paystack; confirmation; tracking by number + phone; static and policy pages incl. Visit us and Fit guarantee; WhatsApp button prefilled per page; cookie consent; SEO incl. LocalBusiness data.
**Storefront, P1:** search; back-in-stock per size; accounts; job status tracking; wedding enquiries; bespoke payment links. **P2:** wishlist; reviews; group page for wedding parties.

**Services, P0:** book an alteration drop-off; book a bespoke consultation; slot picker from shop hours × capacity; confirmations, reminders, reschedule/cancel by signed link.

**Admin, P0:** 2FA sign-in; owner and staff overviews; products with style attributes and size systems; looks; archive-not-delete; inventory by size; orders and fulfilment; appointments day view and walk-ins; alteration price list (owner); alteration jobs with tailor board; POS; delivery settings and riders; staff management; activity log.
**Admin, P1:** bespoke jobs (spec, measurements, owner-approved quote, deposit/balance, configurable stages, fittings); measurement profiles; events (weddings and groups); discounts; customers; reports; content; settings.

**POS, P0:** PWA; search/scan; sizes with stock; add full look; collect jobs and take bespoke payments; cash / MoMo / card reference / split; returns and size exchanges. **P1:** receipts by SMS/print; offline mode; shifts.

## 9. Business rules

1. `available = on_hand − reserved` per variant (design × colour × size). Checkout reserves for 10 minutes; payment converts; expiry or failure releases.
2. A **look** links products; it has no stock or price of its own. Each item is reserved separately. If one item is out in the chosen size, add the rest and say which one is missing. No look discount unless the owner sets one.
3. **Size exchange** = return + sale in one transaction, stock moving both ways; price difference charged or refunded.
4. **Alteration jobs**: `booked → received → in_progress → ready → collected` (or `cancelled`); payment usually at collection; staff pick work items from the owner's price list; items covered by the fit guarantee are GH₵ 0 (policy TBC); uncollected reminders after N days.
5. **Bespoke jobs**: owner-configurable stages (default `consultation → measured → deposit_paid → in_production → fitting → final_adjustments → ready → collected`). No production before the deposit; no collection while a balance remains. The quote is owner-approved.
6. **Appointments**: from shop hours, closures, slot length, capacity, lead time and booking horizon (all settings).
7. **Pay on delivery**: Accra rider only, under an owner limit (default GH₵ 2,000, TBC), can be switched off or blocked per phone; stock held until delivered or cancelled.
8. **Order states**: payment `pending → paid | failed`, `paid → partially_refunded → refunded`, `cod_pending → paid | refused`; fulfilment `unfulfilled → packed → out_for_delivery | shipped | ready_for_pickup → delivered | collected`, `cancelled` (restock) or `returned`.
9. Late payment after the reservation expired: commit if stock is there; otherwise flag `needs_attention` and alert the owner.
10. Offline POS sales sync idempotently (`client_sale_id`); oversells raise owner alerts.
11. One discount code per order.

## 10. Security

- Staff auth: password ≥ 12 (breach-checked), TOTP 2FA (mandatory for owner), recovery codes, `__Host-` cookies, `SameSite=Strict`, idle 8 h / absolute 7 d, lockout after 5 failures, invite-only, re-auth for refunds, price changes, custom job prices, staff changes and exports.
- Customer auth: phone/email OTP (hashed, 10 min, 5 tries, rate-limited, BotID); guest checkout always available.
- Headers: nonce CSP (Paystack allowed only where needed), HSTS preload, nosniff, strict referrer, Permissions-Policy (camera only on `/pos`), admin `noindex` with no third-party scripts.
- Rate limits: OTP, staff login, checkout init, tracking, bookings, newsletter. BotID on checkout, OTP, bookings, enquiries, newsletter, back-in-stock.
- Uploads: scoped client tokens, image types only, ≤ 8 MB, random names, EXIF stripped; private store for personal photos.
- Payments: no card data on our servers; webhook signature + verify; amounts from the server only.
- DB roles: `app_rw` (no DDL; insert-only on `audit_logs`, `inventory_movements`, `webhook_events`), `migrator` (CI only), `readonly` (no auth secrets, no measurements).
- Ghana Data Protection Act 2012 (Act 843): consent records, separate marketing opt-ins, export and erasure (anonymise orders and jobs rather than delete).

## 11. Data model (every column in `docs/05-backend-schema.md`)

UUIDv7 ids; public numbers `SU-7K3QX9` (orders), `SU-J-…` (alteration jobs), `SU-B-…` (bespoke), `SU-A-…` (appointments), `SU-W-…` (events).
Main groups: staff auth · customers and addresses · categories, products (style attributes, size system), product_variants, product_images, size_charts, looks, look_items · locations, inventory_levels, inventory_movements, stock_reservations, oversell_alerts, back_in_stock_requests · carts · orders, order_items, order_events · payments (for an order **or** a job), refunds, webhook_events, idempotency_keys · delivery zones/regions, riders, settings · discounts · pos devices and shifts · shop_hours, shop_closures, appointment_types, appointments, appointment_slot_usage · alteration_work_items, alteration_jobs, alteration_job_items · bespoke_stages, fabrics, bespoke_jobs, bespoke_job_events, measurement_profiles, private_files · events, event_members · notifications · audit_logs.

Critical transactions (SQL in schema § 6): reserve stock; commit on verified payment (idempotent); release expired reservations; POS sale; POS offline sync; size exchange; **book an appointment slot** with a guarded counter; job payments; staff-safe reads.

## 12. Design direction: "Cut" (`docs/04-design-brief.md`)

Idea: **show the cut.** A calm, warm, precise frame, like a well-run fitting room, so the fabric and tailoring lead. Fit information is part of the design.
Tokens: paper `#F5F1EA`, surface `#FFFFFF`, raised `#ECE6DC`, line `#DDD5C8`, line-strong `#B3AA9C`, ink `#141414`, ink-muted `#5C574F`, **signal (oxblood) `#6B1E28`** only for the primary action, bag count, focus and low stock; success `#2F6B3F`, danger `#B3261E`.
Type: Bodoni Moda (display, ≥ 28 px, sentence case), Hanken Grotesk (body/UI, tabular numbers for prices, sizes and measurements). Radius 2 px storefront, 6 px admin. Hairline rules over cards. 4:5 product images, true fabric colour, no filters. Motion 150–250 ms, transform/opacity only, reduced-motion respected.
Banned: gradients, glows, glass, decorative shadows, gold foil effects, invented proof.
Admin: light by default with dark mode; jobs board; appointment day view; POS with ≥ 56 px targets and a big Charge button.
**Not yet approved by the owner: ask me before Phase 4.** Use `/hallmark` for storefront pages as a custom direction; the brief wins on colour, type and voice; Hallmark's Floor wins on accessibility and anti-slop.

## 13. Non-functional targets

Mobile LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 (p75); home JS ≤ 150 KB, product ≤ 170 KB gzipped; checkout usable at 400 kbps; WCAG 2.2 AA; Lighthouse mobile ≥ 90 perf / 100 a11y on key pages. Load tests: 100 users racing for the last 3 units → 3 paid, 0 oversold; 20 users racing for a slot of capacity 2 → exactly 2 bookings. Core coverage ≥ 90%; every P0 flow has a Playwright E2E.

## 14. Build phases (detail in `docs/06-implementation-plan.md`)

| # | Phase | Done when |
|---|---|---|
| 0 | Foundation: monorepo, configs, DB (local + Neon), CI, Vercel, headers, Sentry | Both apps on preview, CI green, migration on a Neon branch |
| 1 | Schema + core domain: money, RBAC, audit, inventory, appointments, jobs, pricing, seed | Coverage ≥ 90%, stock and slot races pass, tamper test |
| 2 | Staff auth, RBAC, activity log | Owner 2FA, staff blocked and logged |
| 3 | Catalogue admin, looks, inventory, CSV import | 10 real designs + 3 looks loaded |
| 4 | Storefront browse (needs design sign-off) | Lighthouse targets met |
| 5 | Cart, checkout, Paystack | All payment E2Es + last-size race |
| 6 | Orders, fulfilment, exchanges, dashboards | No money fields in staff responses |
| 7 | Shop POS | POS sale updates storefront stock instantly |
| 8 | Appointments, alterations, bespoke | Booking → job → collect & pay E2Es; deposit/balance rules |
| 9 | Offline POS | Offline sales sync exactly once; oversell alert |
| 10 | Accounts, weddings & groups, engagement, discounts | OTP, events, payment links, back-in-stock |
| 11 | Reports, hardening, launch | Launch checklist green, no placeholders live |

Run `/code-review` before every merge and `/security-review` after phases 2, 5, 6, 8 and 10.

## 15. Open questions (owner). Build configurable; use flagged placeholders until answered

Bespoke process (fittings, deposit %, lead time, price range) · trousers sold only with jacket? · fit-guarantee terms · alteration price list and turnaround · look discount? · shirt sizing · domain (re-register suitupgh.com?) · shop hours, slot length, capacity · delivery zones, fees, pay-on-delivery limit · returns/exchange policy · rentals? · permission for customer and wedding photos · POS hardware and barcodes · business and Data Protection Commission registration.

## 16. How to work with me

- Plan before code: one detailed plan per phase in `docs/plans/phase-N.md` (superpowers:writing-plans), then stop for my approval.
- Test-first for `packages/core` against a real Postgres; concurrency tests for stock and slots.
- Small commits, one branch and PR per phase. Never commit secrets.
- If something in the docs is unclear, contradictory or depends on an open question, ask me. Don't guess business facts.
- At the end of each phase, report what's done, how it was verified, and anything left or risky.

**Start now:** read `CLAUDE.md` and all of `docs/`, then write the detailed plan for **Phase 0** in `docs/plans/phase-0.md` and stop for my approval.

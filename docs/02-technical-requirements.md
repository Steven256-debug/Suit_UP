# Suit UP Ghana: Technical Requirements Document

| | |
|---|---|
| Status | Draft v1.0, 2026-12-08 |
| Reads with | [PRD](01-prd.md) · [Backend schema](05-backend-schema.md) · [App flow](03-app-flow.md) |

Decisions marked **(call)** were made by the architect during planning and can be revisited; everything else was decided with the owner/developer.

---

## 1. Architecture overview

**Approach B (chosen): one repository, two Next.js apps, shared packages.**

```
                         ┌───────────────────────── Vercel ─────────────────────────┐
  Customers ──HTTPS──▶   │  apps/web  (suitupgh.com)                               │
                         │   Storefront · checkout · account · tracking · webhooks   │
                         │                                                           │
  Owner/Staff ─HTTPS─▶   │  apps/admin (admin.suitupgh.com)                        │
  Shop tablet (PWA) ─▶   │   Dashboard · products · inventory · orders · POS · logs  │
                         │                                                           │
                         │  Scheduled jobs (Vercel Schedules) · Workflows/Queues     │
                         └───────────────┬───────────────────────────────┬───────────┘
                                         │ packages/core (domain logic)  │
                                         ▼                               ▼
                               Postgres (Neon)                 Upstash Redis (rate limits)
                                         │
     ┌──────────────┬──────────────┬─────┴────────┬──────────────┬──────────────┐
     Paystack       Vercel Blob    Resend (email)  SMS (Hubtel/   WhatsApp Cloud  Sentry
     (MoMo, card)   (images)                        Arkesel)       API (Meta)
```

**Why B:** the admin holds money, staff accounts and the audit log. Running it as a separate app on its own subdomain gives it separate cookies, separate auth configuration, stricter security headers and its own deploy, at little extra cost for one developer, because everything shares one codebase and one set of types.

**Rule: all business logic lives in `packages/core`.** Next.js route handlers and server actions in both apps are thin: authenticate → authorize → validate input → call a core function → return. This keeps stock, pricing, order and permission rules in one tested place, used identically by storefront, admin and POS.

## 2. Repository layout

```
suitup/
├─ apps/
│  ├─ web/                 # Storefront (Next.js App Router)
│  │  ├─ app/(shop)/…      # home, shop, product, looks, size guide
│  │  ├─ app/book/…        # alteration, bespoke, weddings booking; manage appointment
│  │  ├─ app/(checkout)/…  # bag, checkout, confirmation
│  │  ├─ app/account/…     # sign-in, orders, addresses, wishlist
│  │  ├─ app/track/…       # order tracking
│  │  └─ app/api/webhooks/paystack/route.ts
│  └─ admin/               # Admin + POS (Next.js App Router, PWA)
│     ├─ app/(auth)/…      # sign-in, 2FA
│     ├─ app/(dash)/…      # overview, products, looks, inventory, orders, appointments, jobs, customers, …
│     ├─ app/pos/…         # POS screens
│     └─ public/sw.js      # service worker (offline POS)
├─ packages/
│  ├─ core/                # domain: catalog, inventory, cart, pricing, orders, payments, appointments, jobs, measurements, pos, audit, rbac
│  ├─ db/                  # Drizzle schema, migrations, seed, db client
│  ├─ auth/                # Better Auth configs (customer + staff), session helpers
│  ├─ ui/                  # shared React components, Tailwind theme tokens
│  ├─ notifications/       # email (React Email + Resend), SMS, WhatsApp adapters + templates
│  ├─ payments/            # Paystack client, webhook verification
│  ├─ validation/          # Zod schemas shared by client + server
│  └─ config/              # tsconfig, eslint, tailwind presets
├─ docs/                   # these documents
├─ turbo.json · pnpm-workspace.yaml · package.json
└─ CLAUDE.md
```

## 3. Technology stack

| Layer | Choice | Notes |
|---|---|---|
| Language | **TypeScript** (strict, `noUncheckedIndexedAccess`) | Everywhere |
| Monorepo | **pnpm workspaces + Turborepo** **(call)** | Cached builds, `turbo run test/lint/build` |
| Framework | **Next.js (App Router, latest stable at setup; pin exact version)**, React 19 | Server Components by default; server actions for mutations; route handlers for webhooks/APIs |
| Runtime | Node.js 24 LTS or 26 LTS on Vercel Fluid Compute | No Edge runtime |
| Styling | **Tailwind CSS v4** with design tokens from [Design brief](04-design-brief.md) | Shared preset in `packages/config` |
| Admin UI kit | **shadcn/ui** (Radix primitives) restyled to brand tokens **(call)** | Accessible tables, dialogs, forms |
| Motion | **Motion** (`motion/react`) for storefront micro-interactions **(call)** | `transform`/`opacity` only; reduced-motion respected |
| Forms | React Hook Form + Zod | Same Zod schema on server |
| Database | **PostgreSQL 16+ on Neon** (via Vercel Marketplace) | Branch per preview deploy; point-in-time restore. Setup rules in § 11.1 |
| ORM / migrations | **Drizzle ORM + drizzle-kit** **(call)** | SQL-close, typed; raw SQL allowed for inventory locks |
| Auth | **Better Auth** **(call)** | Self-hosted in our DB. Two configs: customers (phone/email OTP) and staff (email+password+TOTP 2FA) |
| Payments | **Paystack** (Ghana) | Inline/redirect checkout; MoMo + cards; webhooks; refunds API; MoMo charge API for POS |
| Images | **Vercel Blob**: public store for product/content images, **private store** for measurement photos and bespoke reference photos **(call)** | Uploads via scoped client tokens; AVIF/WebP via `next/image`; private files only through short-lived signed URLs |
| Search | **Postgres full-text + `pg_trgm`** **(call)** | Enough for < 1k products; swap to a search service only if needed |
| Rate limiting | **Upstash Redis** + `@upstash/ratelimit` (Vercel Marketplace) **(call)** | Auth, OTP, checkout, tracking, webhooks |
| Bot protection | **Vercel BotID** on checkout, OTP request, newsletter | Plus Vercel Firewall rules |
| Background work | **Vercel Workflow** (durable order notifications, payment follow-ups), **Vercel Schedules** (reservation sweeper, appointment and collection reminders, low-stock digest) | Idempotent steps |
| Email | **Resend** + React Email | Order receipts, staff invites, owner alerts |
| SMS | **Hubtel** or **Arkesel** (Ghana SMS gateways) **(call)**, behind an adapter | OTP + order updates |
| WhatsApp | **WhatsApp Business Cloud API** (Meta), approved message templates | Order updates; optional, behind an adapter, falls back to SMS |
| Offline POS | Service worker + **IndexedDB via Dexie** | Queue of sales with idempotency keys |
| Barcode | `@zxing/browser` (camera) + keyboard-wedge USB/BT scanners | |
| Receipt printing | ESC/POS over Web Bluetooth/WebUSB, or browser print to 80mm | P1 |
| Analytics | Vercel Web Analytics + Speed Insights; PostHog (EU cloud) optional, consent-gated **(call)** | No PII in events |
| Errors / tracing | **Sentry** (both apps, source maps) | PII scrubbing on |
| Testing | **Vitest** (unit/integration with a real Postgres via Testcontainers or Neon branch), **Playwright** (E2E), **MSW** (mock Paystack/SMS) | |
| CI | GitHub Actions (or Vercel CI): typecheck, lint, test, build, migration check, `pnpm audit` | Required before merge |
| Hosting | **Vercel**: two projects from one repo (`apps/web`, `apps/admin`) | Preview deploys per PR |

## 4. Non-functional requirements

### 4.1 Performance (mobile, Ghanaian 3G/4G)
- Core Web Vitals at p75 (real users): **LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1**.
- Storefront JS shipped to the home page ≤ 150 KB gzipped; product page ≤ 170 KB.
- Product and collection pages are statically rendered and revalidated on change (cache tags; admin edits call `revalidateTag('product:<id>')`). Stock state is fetched fresh (small dynamic island) so cached pages never show stale "in stock".
- Images: responsive `next/image`, AVIF/WebP, explicit sizes, LQIP blur placeholders; hero image ≤ 120 KB on mobile.
- Fonts: self-hosted via `next/font`, subset, `display: swap`, ≤ 2 families + 1 mono.
- Checkout page works on a 400 kbps connection: first interaction < 4 s.

### 4.2 Availability and resilience
- Target 99.9% storefront uptime (Vercel + Neon SLA).
- Paystack outage: checkout shows a clear message and offers pay on delivery (if eligible) or WhatsApp order.
- SMS/WhatsApp outage: notifications retry with backoff (Workflow); failures logged and shown to owner.
- POS keeps working offline (cash/manual references) — see § 9.

### 4.3 Scalability
- Design load: 300 concurrent storefront users after a popular Instagram post, 30 checkouts/minute peak; 20 concurrent booking attempts on one slot.
- Inventory updates use row-level locking; no global locks.
- Load test before launch (k6): 100 users racing for the last 3 units of one size → exactly 3 paid orders, 0 oversells; 20 users racing for one appointment slot of capacity 2 → exactly 2 bookings.

### 4.4 Accessibility
- WCAG 2.2 AA on both apps: keyboard navigable, visible focus, labelled controls, 4.5:1 text contrast, reduced-motion support, POS touch targets ≥ 48 px.

### 4.5 Browser support
- Last 2 versions of Chrome, Safari (iOS 16+), Samsung Internet, Firefox, Edge. Opera Mini: storefront readable, checkout via redirect payment.

### 4.6 SEO
- Server-rendered HTML, canonical URLs, `Product` + `Offer` + `BreadcrumbList` JSON-LD, sitemap.xml, robots.txt, `LocalBusiness`/`ClothingStore` JSON-LD (address, hours, phone), dynamic Open Graph images per product and look (for WhatsApp/Instagram link previews).

## 5. Authentication

### 5.1 Staff (admin app)
- Email + password (min 12 chars, checked against breached-password list via k-anonymity HIBP API) **+ TOTP 2FA**.
- **Owner: 2FA mandatory.** Staff: 2FA enforced by owner setting (default on).
- Recovery codes (10, single-use, hashed). Lost 2FA for staff → owner resets; for owner → recovery codes or documented break-glass procedure.
- Sessions: database-backed, cookie `__Host-` prefixed, `HttpOnly`, `Secure`, `SameSite=Strict`, idle timeout 8 h (POS devices 12 h), absolute 7 days. Owner can revoke any session.
- Re-authentication (password or TOTP within last 10 min) required for: refunds, price changes, staff/role changes, exporting data, changing payout/payment settings.
- Login protection: rate limit per IP and per account; exponential lockout after 5 failures; new-device sign-in email to owner.
- No self-registration. Staff join by owner invite link (single-use, 48 h expiry).

### 5.2 Customers (storefront)
- Passwordless: one-time 6-digit code by SMS (phone) or email. Codes hashed, 10 min expiry, 5 attempts, rate limited per phone/IP, BotID-protected.
- Optional "Continue with Google" **(call, P2)**.
- Guest checkout always available. Guest orders link to an account later when the same verified phone signs in.
- Sessions: `HttpOnly`, `Secure`, `SameSite=Lax`, 30-day rolling.

## 6. Authorization (RBAC)

Permissions are checked **in `packages/core` service functions**, not only in UI. Every core function that mutates or reads sensitive data takes an `actor` and calls `assertCan(actor, permission)`.

| Permission | Owner | Staff |
|---|:-:|:-:|
| `dashboard.view_financials` (revenue, AOV, totals, cost, margins) | ✅ | ❌ |
| `dashboard.view_operational` (orders to action, low stock) | ✅ | ✅ |
| `product.create`, `product.edit_details` (title, description, images, tags) | ✅ | ✅ |
| `product.edit_price` (price, compare-at, cost) | ✅ | ❌ |
| `product.archive` | ✅ | ❌ |
| `product.delete` (never-sold drafts only) | ✅ | ❌ |
| `inventory.view` | ✅ | ✅ |
| `inventory.adjust` (with reason) | ✅ | ✅ |
| `order.view`, `order.update_fulfilment`, `order.assign_rider` | ✅ | ✅ |
| `order.cancel` (unpaid / unfulfilled) | ✅ | ✅ |
| `order.refund` | ✅ | ❌ |
| `pos.sell`, `pos.shift_open_close` | ✅ | ✅ |
| `pos.discount_custom` | ✅ | ❌ (presets only) |
| `pos.view_shift_totals_money` | ✅ | ❌ (sees cash counted vs expected *difference* only) |
| `customer.view` | ✅ | ✅ (no lifetime spend) |
| `discount.manage` | ✅ | ❌ |
| `content.manage` (looks, home sections, pages, customer posts) | ✅ | ✅ |
| `appointment.view`, `appointment.manage` (book, reschedule, arrive, no-show) | ✅ | ✅ |
| `appointment.configure` (hours, slot length, capacity, types) | ✅ | ❌ |
| `job.view`, `job.create`, `job.update_status` (alterations, bespoke) | ✅ | ✅ |
| `job.price_from_list` (pick priced work items) | ✅ | ✅ |
| `job.price_custom` (custom alteration price, bespoke quote) | ✅ | ❌ (can propose; owner approves) |
| `job.view_money` (job totals, deposits, balances) | ✅ | ✅ for the job in hand (needed to collect payment); ❌ in lists and reports |
| `measurement.view`, `measurement.record` | ✅ | ✅ |
| `measurement.export_delete` (data requests) | ✅ | ❌ |
| `services.manage` (alteration price list, bespoke stages, fabrics) | ✅ | ❌ |
| `event.manage` (weddings & groups) | ✅ | ✅ |
| `delivery.manage` (zones, fees, COD rules) | ✅ | ❌ |
| `staff.manage` | ✅ | ❌ |
| `audit.view`, `audit.export` | ✅ | ❌ |
| `reports.view`, `reports.export` | ✅ | ❌ |
| `settings.manage` | ✅ | ❌ |

Response shaping: list/detail queries for staff **omit** financial fields at the query level (not just hidden in UI).

## 7. Security requirements

### 7.1 Application
- **Input validation**: every server action and route handler validates input with Zod; unknown fields rejected.
- **Server-side pricing**: cart and checkout totals computed only on the server from DB prices, discount rules and delivery fees. Client sends `variantId` + `qty` only.
- **SQL**: Drizzle parameterised queries; raw SQL only through tagged templates; no string concatenation.
- **XSS**: React escaping; no `dangerouslySetInnerHTML` except sanitized rich text (DOMPurify server-side) for product descriptions.
- **CSRF**: Server Actions' built-in origin check; route handlers that mutate check `Origin`; `SameSite` cookies.
- **Security headers** (both apps, set in `next.config` / `proxy.ts`):
  - `Content-Security-Policy` with per-request nonces; `script-src 'self' 'nonce-…' https://js.paystack.co`; `frame-src https://checkout.paystack.com`; `frame-ancestors 'none'`.
  - `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
  - `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera allowed only on admin `/pos` for barcode scanning).
  - Admin: `X-Robots-Tag: noindex`, stricter CSP (no third-party scripts at all).
- **Rate limits** (Upstash, sliding window): OTP request 3/10 min per phone & 10/h per IP; staff login 5/15 min per account; checkout init 10/min per session; order/job tracking 10/min per IP; bookings 5/h per phone and 20/h per IP; newsletter 5/h per IP.
- **BotID** on checkout initialisation, OTP requests, appointment booking, wedding enquiry, newsletter, back-in-stock signup.
- **Uploads**: admin only; client upload tokens scoped to image MIME types and ≤ 8 MB; filenames randomised; EXIF stripped on processing.
- **Order tracking** requires order number **and** phone number match; responses don't reveal which one was wrong.
- **IDs**: public-facing identifiers are non-sequential (order number `SU-7K3QX9`, UUIDv7 internally).
- **Secrets**: only in Vercel environment variables (`vercel env`); never in repo; separate keys per environment; Paystack **test** keys outside production.
- **Dependencies**: lockfile committed; `pnpm audit` and Dependabot/Renovate; review new packages before adding.

### 7.2 Payments
- Never touch card data: Paystack hosted/inline checkout (PCI DSS scope SAQ-A).
- **Never trust the redirect.** An order becomes `paid` only after (a) a webhook with a valid `x-paystack-signature` (HMAC-SHA512 of raw body with secret key, constant-time compare) **and/or** (b) server-side `GET /transaction/verify/:reference`, and the verified amount + currency (GHS) + reference match the order exactly.
- Webhook handler: verify signature → store event in `webhook_events` (unique on provider event id) → return 200 fast → process idempotently (Workflow step). Optional allowlist of Paystack webhook IPs as a second check.
- Refunds via Paystack Refund API, owner-only, re-auth required, logged.
- **Bespoke deposits/balances (P1)**: the admin creates a Paystack payment for a job (amount from the job's server-side balance, never typed by the customer) and sends the link by SMS/WhatsApp; the same webhook/verify rules mark the job payment paid.

### 7.3 Data
- Encryption in transit (TLS 1.2+) and at rest (Neon).
- **Least-privilege DB roles**: `app_rw` (used by apps; no DDL; **no UPDATE/DELETE on `audit_logs`**), `migrator` (DDL, CI only), `readonly` (reports/debugging).
- **Audit log tamper-resistance**: insert-only grants + a trigger that rejects UPDATE/DELETE; each row stores `prev_hash` and `hash = sha256(prev_hash || row_content)` so any edit breaks the chain; nightly job verifies the chain and alerts owner on mismatch.
- **PII minimisation**: store only what fulfilment needs (name, phone, address/zone, optional email). No dates of birth, no ID numbers.
- **Measurements and reference photos** are personal data: stored only for customers with a job, private Blob store (signed URLs, short expiry), never on public pages, excluded from analytics and logs, exportable and erasable on request (jobs keep a snapshot with the person anonymised).
- **Backups**: Neon point-in-time restore (7+ days) plus a nightly logical dump to separate storage; restore drill before launch.
- **Retention**: logs 2 years; abandoned carts 30 days; OTP records 24 h; webhook payloads 1 year.
- **Compliance**: Ghana **Data Protection Act, 2012 (Act 843)**: register with the Data Protection Commission, privacy notice, consent for marketing messages (separate opt-in for SMS/WhatsApp marketing), honour access/deletion requests (anonymise orders rather than delete, for accounting).

### 7.4 Operations
- Vercel Firewall: managed rules on, rate-limit rule on `/api/*`, block known-bad bots.
- Admin may optionally be restricted with Vercel deployment protection / IP allowlist for the shop's network **(owner option)**.
- Sentry alerts: error spikes, webhook failures, payment verification mismatches.
- Security review (`/security-review` in Claude Code + manual OWASP ASVS L2 checklist) before launch and before each major release.

## 8. Inventory and checkout concurrency

The core correctness requirement. Implementation in [Backend schema § 6](05-backend-schema.md#6-critical-queries-and-transactions).

- `inventory_levels(variant_id, on_hand, reserved)` per variant (single location in v1, keyed by `location_id` for future).
- **Reserve** (checkout start): in one transaction, `UPDATE inventory_levels SET reserved = reserved + :qty WHERE variant_id = :v AND on_hand - reserved >= :qty RETURNING …` for each line (ordered by variant id to avoid deadlocks). If any line affects 0 rows → roll back, tell the customer which item ran out. Insert `stock_reservations` rows with `expires_at = now() + 10 min`.
- **Commit** (payment verified): decrement `on_hand` and `reserved`, insert `inventory_movements` (`reason = sale_online`), mark reservations `converted`. Idempotent per order.
- **Release** (expiry/cancel/fail): Schedules job every minute releases expired reservations; payment failure releases immediately.
- **Late payment edge case**: if a payment succeeds after its reservation expired and stock is gone, the order goes to `needs_attention`, the owner is alerted, and the customer is contacted / auto-refunded per owner choice.
- **Appointment slots** use the same guarded-update pattern on a per-slot counter (`appointment_slot_usage`), so two people can never take the last place in a slot ([Backend schema § 6.7](05-backend-schema.md#67-book-an-appointment-slot-no-overbooking)).
- **Size exchange**: return and new sale in one transaction, both stock rows locked in variant-id order.
- **POS online sale**: single transaction, `on_hand - reserved >= qty` check, decrement, ledger row (`sale_pos`).
- **POS offline sale sync**: applied with idempotency key; decrement allowed below available; if `on_hand < 0` or `on_hand < reserved` after apply → create `oversell_alerts` row, notify owner.

## 9. Offline POS design

- Admin app is a PWA (`manifest.webmanifest`, service worker). POS routes, assets and a **catalog snapshot** (products, variants, prices, barcodes, last-known stock) are cached; snapshot refreshes every 5 minutes when online and on demand.
- Each sale gets a client-generated **UUIDv7 `client_sale_id`** (idempotency key) and is written to IndexedDB first, then posted. If offline, it stays in an outbox.
- Outbox sync: on `online` event + every 30 s; POST batch to `/api/pos/sync`; server applies each sale once (unique constraint on `client_sale_id`), returns per-sale results.
- Offline allowed payments: cash; MoMo/card with a manually entered reference (marked `unverified` until owner reconciles). Paystack MoMo prompt requires a connection.
- Offline sessions: device must have signed in online within the last 12 h; offline sales are attributed to that staff session.
- UI clearly shows **Offline – N sales waiting to sync**.

## 10. Notifications

| Event | Customer | Owner | Staff |
|---|---|---|---|
| Order placed (paid / COD) | SMS/WhatsApp + email | Push/email (owner setting) | Dashboard badge |
| Payment failed | SMS with retry link | – | – |
| Packed / out for delivery (rider name+phone) / shipped (courier+waybill) / ready for pickup | SMS/WhatsApp | – | – |
| Delivered / collected | SMS/WhatsApp (+ review request P2) | – | – |
| Low stock (threshold, by size) | – | Daily digest | Dashboard |
| Oversell from offline POS | – | Instant | Dashboard |
| Back in stock | SMS/WhatsApp/email (opted-in) | – | – |
| Appointment booked / rescheduled / reminder (day before) | SMS/WhatsApp | – | Day view |
| Job received / ready / uncollected reminder / bespoke stage change | SMS/WhatsApp | – | Jobs board |
| Bespoke deposit or balance paid | SMS/WhatsApp receipt | Email | – |
| New wedding/group enquiry | Auto-reply | Instant | Dashboard |
| New device sign-in, role change, refund | – | Email | – |

All sends go through `packages/notifications` with a channel adapter interface (`EmailChannel`, `SmsChannel`, `WhatsAppChannel`), a `notifications` table for status/retries, and templates in one place.

## 11. Environments and delivery

| Env | Web | Admin | DB | Payments |
|---|---|---|---|---|
| Local | `localhost:3000` | `localhost:3001` | Local Postgres (Docker) or Neon dev branch | Paystack test keys |
| Preview (per PR) | Vercel preview URL | Vercel preview URL | Neon branch per preview | Test keys |
| Production | `suitupgh.com` | `admin.suitupgh.com` | Neon main | Live keys |

### 11.1 Neon setup rules
- **Create through Vercel** (Storage → Create Database → Neon), not by hand, so env vars and preview branches are wired automatically. The owner/developer does this in their own account; connection strings never go into chat, commits or screenshots. Locally: `vercel link` then `vercel env pull .env.local` (git-ignored). Reset the DB password if a string ever leaks.
- **Region**: Neon has no African region. Use **Frankfurt (`aws-eu-central-1`)** and set Vercel Functions to the **same region** (`fra1`).
- **Driver**: transactions (stock reserve/commit, POS sync, slot booking) need an interactive transaction, so use Neon's WebSocket `Pool` (or `node-postgres`) with Drizzle. The HTTP driver only for simple one-shot reads, if at all.
- **Pooled vs direct**: apps use the **pooled** URL (`DATABASE_URL`); migrations, trigger/role setup and the owner bootstrap CLI use the **direct** URL (`DATABASE_URL_UNPOOLED`). Only transaction-scoped locks (`pg_advisory_xact_lock`) — session locks don't survive the pooler.
- **Scale-to-zero**: **off** on the production branch (no cold start for the first shopper); on for preview/dev branches.
- Phase 0 can run entirely on local Docker Postgres; Neon is needed from the first preview deploy.

### 11.2 Migrations and config
- Migrations: generated by drizzle-kit, reviewed, committed; applied by CI to preview branch, then to production on deploy (migrator role). Expand-then-contract for breaking changes.
- Seed script: categories, delivery zones, sample products (dev only), owner account bootstrap (prod: one-time CLI command, prints invite link).
- Feature flags via Vercel Flags / env for unfinished features.

## 12. Observability

- Sentry: errors, performance traces, release tracking.
- Structured logs (JSON) with request id; never log PII, OTPs, tokens or payment payload secrets.
- Custom metrics (`metric()` from `@vercel/functions`): `checkout.started`, `checkout.paid`, `payment.verify_mismatch`, `inventory.reservation_failed`, `pos.sale`, `pos.sync_conflict`, `notification.failed`.
- Health check endpoint (DB reachable, Paystack reachable) for uptime monitoring.

## 13. Testing strategy

| Layer | What | Tool |
|---|---|---|
| Unit | Pricing, look add-to-bag, discount rules, delivery fee calc, alteration pricing, RBAC matrix, order/job/appointment state machines, money formatting | Vitest |
| Integration | Inventory reserve/commit/release under concurrency, size exchange, slot booking under concurrency, bespoke deposit/balance rules, webhook idempotency, POS sync replay, audit hash chain | Vitest + real Postgres |
| E2E | Browse → add full look → checkout (Paystack test mode) → confirmation → fulfil → tracking; book alteration → job → ready → collect at POS; bespoke consultation → job → deposit → collected; POS sale and size exchange; staff can't see revenue; offline POS sync | Playwright |
| Security | Auth flows, permission denials on every owner-only action, header checks, rate limits | Vitest + Playwright |
| Load | Last-units race (100 users, 3 units) and slot race (20 users, capacity 2) | k6 |
| Accessibility | axe checks in Playwright on key pages | @axe-core/playwright |

Coverage target: `packages/core` ≥ 90% lines; apps covered by E2E for every P0 flow.

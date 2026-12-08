# Suit UP Ghana: App Flow Document

| | |
|---|---|
| Status | Draft v1.0, 2026-12-08 |
| Reads with | [PRD](01-prd.md) · [Design brief](04-design-brief.md) · [Backend schema](05-backend-schema.md) |

How every user moves through the system: sitemaps, flows, state machines and edge cases. Items marked **(TBC)** depend on owner answers in [PRD § 10](01-prd.md#10-open-questions-owner).

---

## 1. Sitemaps

### 1.1 Storefront (`suitupgh.com`, TBC)

```
/                                 Home
/shop                             All products (filters: category, size, colour, style, price, in stock)
/shop/[category]                  suits · tuxedos · shirts · ties-accessories · knitwear · outerwear (TBC)
/products/[slug]                  Product page (?size=50 preselects)
/looks/[slug]                     A styled look (suit + shirt + tie), add all in one tap
/new                              New arrivals
/search?q=
/size-guide                       EU jacket size ↔ chest, shirt sizes, how to measure yourself
/bag · /checkout · /checkout/pay/[orderNumber]
/order/[orderNumber]/thanks       Confirmation (signed token)
/track                            Track an order or a job (number + phone)
/book                             Choose a service
/book/alteration                  Alteration booking
/book/bespoke                     Bespoke consultation booking
/weddings                         Weddings & groups: what we do + enquiry
/appointment/[ref]                Manage booking (signed link: reschedule / cancel)
/account/sign-in · /account · /account/orders/[no] · /account/jobs/[no] · /account/addresses
/about · /visit · /contact · /faq
/policies/delivery · /policies/returns · /policies/fit-guarantee · /policies/privacy · /policies/terms
```

Header: logo, Shop, Looks, Bespoke, Alterations, Weddings, search, account, bag. Footer: visit-the-shop block (address, hours, map link), newsletter, WhatsApp, Instagram, policies. Floating WhatsApp button prefilled with the current page ("Hi, I'm asking about the Grey Double-Breasted Suit, size 50").

### 1.2 Admin (`admin.suitupgh.com`)

```
/sign-in · /sign-in/2fa · /invite/[token] · /recover
/                                 Overview (owner: money + ops; staff: ops only)
/orders · /orders/[id]
/appointments                     Day / week view, new booking, walk-in
/jobs/alterations · /jobs/alterations/new · /jobs/alterations/[id]
/jobs/bespoke · /jobs/bespoke/new · /jobs/bespoke/[id]
/events · /events/[id]            Weddings & groups (P1)
/products · /products/new · /products/[id]
/looks · /looks/[id]
/inventory · /inventory/alerts
/customers · /customers/[id]      incl. measurements tab
/services*                        Alteration price list, bespoke stages, appointment types
/discounts* · /reports* · /delivery* · /staff* · /activity* · /settings* (incl. shop hours)
/pos · /pos/shift · /pos/history
/account
```
`*` owner only. Staff opening an owner route get a "not available" page and the attempt is logged.

## 2. Customer flows: shopping

### 2.1 Instagram → full look → paid order (target < 3 minutes)

```
Instagram caption / bio link ─▶ /products/[slug]
   gallery (front, back, detail, styled) · price · sizes 44–58, out-of-stock sizes struck through
   "Not sure of your size?" → size guide sheet (EU size ↔ chest cm/in, "measure yourself" steps)
   ▼
Choose size → [Add to bag]
   │
   ├─ "Complete the look" panel under the suit: Shirt (pick size) · Tie
   │     [Add the full look] → each item added in its own size; any missing size named
   ▼
Bag drawer: items, subtotal, note "Free adjustments at our Dansoman shop" (wording per fit-guarantee policy, TBC)
   ▼
/checkout (one page, 4 sections)
   1. Contact     phone (+233, required), name, email (optional), marketing opt-in (unticked)
   2. Delivery    ( ) Accra rider → zone → address + landmark (+ GhanaPost GPS optional)
                  ( ) Other region → region → town + address
                  ( ) Pick up at the shop (Dansoman, Sahara bus stop) → free
                      ☐ "Book a fitting when I collect" → slot picker (creates appointment)
   3. Discount    code
   4. Payment     MoMo · Card · Pay on delivery (Accra rider, under limit, enabled)
   [Pay GH₵ 1,580]
   ▼ server: validate → recompute → reserve each line (10 min) → order pending → Paystack init
   ├─ MoMo/Card → Paystack → webhook verify (signature, amount, currency, reference) → paid → commit stock
   └─ Pay on delivery → cod_pending, stock held until delivered/cancelled
   ▼
/order/[no]/thanks · SMS/WhatsApp: "Suit UP: order SU-7K3QX9 confirmed, GH₵ 1,580. Track: suitupgh.com/track"
```

**Edge cases**
| Case | Behaviour |
|---|---|
| One item of the look is out in the chosen size | Others are added; panel says "Shirt in 16 is sold out. Pick another size or skip it" |
| Size sells out while in bag | Bag and checkout name the item; nothing charged |
| Popup closed / MoMo declined / timeout | Order stays pending or fails; stock released on failure; retry link by SMS |
| Paid after reservation expired | Commit if stock is there; otherwise `needs_attention`, owner alerted, customer told "we're confirming your size" |
| Double click on Pay | Idempotency key returns the same order |
| Customer unsure between two sizes | Product page offers "Ask on WhatsApp" prefilled with the item and both sizes; pickup + fitting option shown |

### 2.2 Size swap after delivery (common)

```
Customer messages on WhatsApp or comes to the shop
  → staff opens the order → [Exchange size] (or POS → Return/Exchange)
  → choose item + new size (live stock) → one transaction: return_restock old size + sale of new size
  → same price: no money moves; different price: difference charged/refunded
  → if delivered by rider again: new delivery fee per policy (TBC, Q10)
```

### 2.3 Sign-in, tracking, back-in-stock
- Sign-in: phone/email → 6-digit code → session; guest orders, jobs and appointments with the same verified phone are linked.
- `/track`: order number **or** job number + phone → timeline. No match → generic "couldn't find that" (rate limited).
- Sold-out size → "Notify me when back" → sent once when stock goes 0 → >0.

## 3. Customer flows: services

### 3.1 Book an alteration

```
/book/alteration
  1. Garment     ( ) Suit jacket ( ) Trousers ( ) Full suit ( ) Shirt ( ) Other
                 Bought from Suit UP? ( ) Yes → order no. or phone (optional)  ( ) No
  2. What needs doing  ☐ Shorten trousers ☐ Take in waist ☐ Shorten sleeves ☐ Taper … (owner's list, TBC)
                       "from GH₵ X" shown if the owner publishes prices; final price set at drop-off
  3. Drop-off slot     date → available times (shop hours × capacity) 
  4. Contact           name, phone
  [Book drop-off] → guarded slot booking → appointment (type alteration_dropoff)
  → SMS/WhatsApp confirmation + manage link → reminder the day before
```

### 3.2 Book a bespoke consultation

```
/book/bespoke
  The process (from owner, TBC): consultation & measurements → deposit → fittings → collection; typical time X weeks
  1. Occasion      wedding · work · event · other;  date needed by
  2. Style notes   free text + up to 3 reference photos (optional, private upload)
  3. Slot          consultation slots (longer, fewer per day)
  4. Contact
  [Book consultation] → appointment (type bespoke_consultation) → confirmation + reminder
  If "date needed by" is sooner than the typical lead time → warning: "That's tight. We'll confirm on WhatsApp."
```

### 3.3 Weddings & groups (P1)

```
/weddings → real wedding credits (with permission) → enquiry:
  wedding date, organiser name/phone, party size, groom vs groomsmen looks, colours, budget band (optional)
  → event created (status enquiry) → owner/staff follow up on WhatsApp
  → staff book a group fitting (appointment linked to the event, capacity = party size)
P2: organiser gets a link; each member picks size or books measurement; organiser sees progress.
```

### 3.4 Manage a booking

`/appointment/[ref]` (signed link from the SMS): see details → reschedule (pick a new free slot) or cancel. Cancelling frees the slot. Staff see the change on the day view.

## 4. Admin flows

### 4.1 Staff onboarding and sign-in
Owner invites (name, email, role) → invite link (48 h, single use) → password (≥ 12, breach-checked) → TOTP 2FA + recovery codes → sign-in. 5 failures → 15 min lock + owner notified.

### 4.2 Create a product

```
/products/new
  Details:  title ("Grey Double-Breasted Suit"), description, category, style attributes
            (breasting: single/double · pieces: 2/3 · lapel: notch/peak/shawl · fit: slim/regular · fabric), tags
  Media:    drag-drop → Blob → reorder → alt text required
  Sizes:    size system ▾ (EU jacket 44–58 · shirt collar · S–XXL · one size) → pick sizes stocked
  Colours:  name + swatch → variant grid
  Variants: SKU (auto SU-SUI-GRY-DB-50), barcode, price*, compare-at*, cost*, opening stock, threshold
  Look:     optional "styled with" → pick shirt + tie (creates/updates a look)
  [Save] → one transaction (product, variants, stock, movements) → audit → revalidate caches
```
`*` owner only. Staff-created products save as **Draft – needs price**.

Bulk start: a CSV import (title, category, sizes, price, colour) seeds the catalogue from the Instagram captions; photos added after.

### 4.3 Alteration job (at the counter)

```
Customer arrives (booked or walk-in) → /jobs/alterations/new (or from today's appointment → [Start job])
  Customer: search by phone or create
  Garment(s): description, bought here? (link order)
  Work items: pick from price list (staff can't type a custom price; owner can) → total shown
             items covered by the fit guarantee show GH₵ 0 (policy, TBC)
  Measurements/notes: e.g. "trousers −3 cm, waist −2 cm"
  Due date (suggested from turnaround settings), tag number on the garment
  Payment: ( ) on collection (default)  ( ) now via POS
  [Create job] → job SU-J-4821 status received → SMS "We've got your suit. Ready by Thu 12 Dec."
Tailor board: received → in_progress → ready  ([Mark ready] → SMS "Your suit is ready to collect")
Collection: POS → find job → take payment (if any) → [Collected] → audit
Not collected after N days → reminder SMS (setting)
```

### 4.4 Bespoke job (stages configurable, TBC)

```
From the consultation appointment → [Start bespoke job]
  Spec: garment type, fabric (from fabric list or free text), style options, photos
  Measurements: new measurement profile (or reuse latest) — taken by [staff], dated
  Quote: price set by owner (staff can propose; owner approves)
  Deposit: X% (setting) → POS payment or payment link (P1) → stage deposit_paid
  Production: in_production → fitting (book fitting appointment) → final_adjustments → ready → collected
  Balance: must be paid before [Collected]
  Each stage change: timeline entry, optional SMS to customer, audit log
```

### 4.5 Fulfil an online order
As before: packed → rider → out for delivery → delivered; or packed → courier + waybill → delivered; or packed → ready for pickup → collected (verify order no + phone). Pay-on-delivery: record cash/MoMo received; refused → cancel, restock, optional block. Each step notifies the customer and is audited.

### 4.6 Appointments day view

```
/appointments (today)
  09:00  Alteration drop-off · Kwame A. · trousers hem      [Arrived] [No-show]
  10:00  Bespoke consultation · Yaw M. · wedding 14 Feb       [Arrived] → [Start bespoke job]
  11:00  Fitting · SU-B-0213 (bespoke)                        [Arrived]
  13:00  Group fitting · Mensah wedding (6 people)            [Arrived]
  [+ Walk-in] [+ Book for a customer]
```

### 4.7 Inventory, refunds, activity log
Same as the reference design: adjust with reason → movement + audit; refund is owner-only with re-auth, through Paystack or recorded as cash; activity log filters, detail, CSV export, chain-verified badge.

## 5. POS flows

### 5.1 Sale (goods)
Search / scan / category → tile → size sheet with live stock per size → add. On a suit tile: [Add full look]. [Charge] → cash (change) · MoMo (Paystack prompt or manual ref) · card (terminal ref) · split. Server: idempotent sale (`client_sale_id`), stock decrement, order `channel=pos`, audit. Receipt: screen / SMS / WhatsApp / print.

### 5.2 Sale (services)
[Collect job] → scan tag or type job number / phone → shows work items and balance → take payment → mark collected. [Bespoke payment] → job → deposit or balance → payment recorded against the job.

### 5.3 Return / exchange
Find order (receipt, order no., phone) → items → condition (unworn / worn / altered) → exchange (new size from live stock) or refund within policy. Altered items: not returnable by default (setting, TBC).

### 5.4 Offline
Banner "Offline – sales will sync". Goods sales (cash, manual MoMo/card ref) queue in IndexedDB. Job collections allowed offline if the job was in the last snapshot. On reconnect: each sale applied once; oversells raise owner alerts.

### 5.5 Shifts
Open with float; close with cash count; staff see only the difference; owner sees totals by method.

## 6. State machines

### 6.1 Order payment
`pending → paid | failed`; `paid → partially_refunded → refunded`; `cod_pending → paid | refused (→ cancelled)`.

### 6.2 Order fulfilment
`unfulfilled → packed → out_for_delivery | shipped | ready_for_pickup → delivered | collected`; before dispatch → `cancelled` (restock); after → `returned` (partial/full). POS sales start as `collected`.

### 6.3 Appointment
`booked → confirmed → arrived → completed`; `booked|confirmed → cancelled | rescheduled (new appointment linked)`; `confirmed → no_show`.

### 6.4 Alteration job
`booked → received → in_progress → ready → collected`; `received|in_progress → cancelled`; payment state separate: `unpaid | paid | not_required`.

### 6.5 Bespoke job
Stages from the owner's configured list (default `consultation → measured → deposit_paid → in_production → fitting → final_adjustments → ready → collected`), plus `cancelled`. Rules: can't enter `in_production` without deposit; can't enter `collected` with a balance > 0. Fittings may repeat.

All transitions are enforced in `packages/core` and write a timeline event and an audit entry.

## 7. Background flows

| Trigger | Flow |
|---|---|
| Every minute | Release expired stock reservations; expire unpaid pending orders after 60 min |
| Paystack webhook | Verify → store event → confirm order or job payment → commit stock → notify |
| Daily 08:00 | Appointment reminders for tomorrow; uncollected-job reminders; jobs overdue list to staff |
| Stock 0 → > 0 | Back-in-stock notifications |
| Nightly | Low-stock digest (by size), audit chain verification, backup dump, cleanup |
| POS outbox | Idempotent sync; oversell alerts |

## 8. Error and empty states (must be designed)

Storefront: empty bag, no results, size sold out, whole look partly unavailable, no free slots on a day, payment failed / pending (MoMo waiting), order or job not found, booking link expired, 404/500, offline.
Admin: no orders/appointments/jobs yet, permission denied, POS offline, sync conflicts, session expired mid-form (state kept), overdue jobs, webhook failures.

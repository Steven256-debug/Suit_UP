# Suit UP Ghana: Product Requirements Document (PRD)

| | |
|---|---|
| Product | Suit UP online store, service bookings, admin dashboard and shop POS |
| Owner | Suit UP Ghana (business owner) |
| Builder | Solo developer, building with Claude Code |
| Status | Draft v1.0, 2026-12-08. Built from public information; items marked **(TBC)** wait on the owner (§ 10) |
| Related | [Technical requirements](02-technical-requirements.md) · [App flow](03-app-flow.md) · [Design brief](04-design-brief.md) · [Backend schema](05-backend-schema.md) · [Implementation plan](06-implementation-plan.md) |

---

## 1. Summary

Suit UP Ghana is a menswear business with a shop at Sahara bus stop, Dansoman, Accra. It sells **ready-to-wear suits and tuxedos**, shirts, ties, ascots and seasonal knitwear, makes **bespoke suits**, and does **in-house alterations**, including on suits bought elsewhere (its "Suit UP fit guarantee"). It sells through Instagram (@_suitupgh, about 19K followers, 900+ posts), WhatsApp and phone calls, and walk-ins at the shop. Weddings are a large share of the work: planners and photographers credit Suit UP as the groom's suitmaker.

What the public posts tell us:

| Fact | Source |
|---|---|
| Ready-to-wear suits GH₵ 1,000–1,200; tuxedos GH₵ 1,200–1,500; starter two-piece GH₵ 600 | Post captions |
| Shirts GH₵ 250–300; ties GH₵ 70–90; ascot GH₵ 100 | Post captions |
| Suits sized by European jacket size 44–58; each design has only some sizes in stock | Post captions |
| Every product post sells the full look: suit + shirt + tie | Post captions |
| Styles: single and double-breasted, two- and three-piece, peak lapels, pinstripes, velvet and patterned tuxedos, earthy and neutral tones | Post captions and images |
| Their old site, suitupgh.com, no longer resolves | DNS check, 2026-12-08 |

We are building four things on one database and one stock count:

1. **The storefront** (`suitupgh.com`, TBC): browse ready-to-wear, buy the full look, pay with MoMo/card/on delivery.
2. **Service bookings** on the storefront: book an alteration, a bespoke consultation, or a wedding/group fitting.
3. **The admin dashboard** (`admin.suitupgh.com`): products, stock, orders, appointments, alteration and bespoke jobs, reports, activity log.
4. **The shop POS**: in-shop sales of goods *and* services (alterations, bespoke deposits and balances) from the same stock and records, working offline.

## 2. Why we are building it

- **The website is gone.** The link in their bio is dead. Anyone tapping it now gets an error.
- **DMs and calls don't scale.** Every caption ends with "WhatsApp/call". Each sale is a conversation about size, stock, price and delivery. The site should answer those questions on its own.
- **Sizes are confusing.** Customers have to know their European jacket size. A clear size guide and live size stock remove the most common question.
- **Services are untracked.** Alterations and bespoke orders run over days or weeks with fittings in between. Today nothing tracks who is due when, what's been paid, and what's ready.
- **No numbers.** The owner can't see what sells, which sizes run out, or how much the services earn.

## 3. Goals, non-goals, anti-goals

### Goals
- G1. A customer from an Instagram link can buy a suit, shirt and tie in their size on a phone in under 3 minutes, on mobile data.
- G2. One stock count per size across online and the shop. No online oversells; offline POS oversells are flagged at once.
- G3. Booking an alteration, bespoke consultation or wedding fitting takes under a minute, with confirmation by SMS/WhatsApp.
- G4. Every alteration and bespoke job has a visible status, due date, and payment state. Nothing gets lost between fittings.
- G5. The owner sees sales, services income, top products and sizes running low, split by channel.
- G6. Security good enough to be a reference build in Ghana: no card data on our servers, strong admin auth, tamper-proof activity log.
- G7. One developer can run and maintain it.

### Non-goals (v1)
- International shipping.
- Fully online made-to-measure (customers entering their own measurements and ordering bespoke without visiting). Bespoke starts with a consultation at the shop.
- A native app (storefront is fast mobile web; admin/POS is a PWA).
- Multiple shops or warehouses (one location; schema doesn't block more).
- Suit rental (not seen in their posts; TBC, Q11).
- Loyalty points, gift cards (v2 candidates).

### Anti-goals
- A generic template look, or a copy of another brand's site.
- Fabricated proof: invented reviews, ratings, customer counts. Only real customer posts and real wedding credits, with permission.
- Checkout that breaks on slow connections or forces account creation.
- Staff seeing revenue, deleting products or changing prices.
- Any way for a customer to change a price from the browser.
- Collecting more body or personal data than the work needs.

## 4. Users and roles

| Role | Who | What they need |
|---|---|---|
| **Customer (guest)** | Men in Accra buying for work, church, events and weddings; mostly arriving from Instagram on phones | See the suit in their size, buy the full look, pay with MoMo, book a fitting |
| **Customer (account)** | Repeat and bespoke customers | Order history, saved addresses, saved measurements (bespoke), job status |
| **Groom / group organiser** | Someone outfitting a wedding party | Book a group fitting, see everyone's status in one place (P1/P2) |
| **Owner** | Business owner | Everything: catalogue, prices, stock, orders, services, revenue, reports, staff, settings, activity log |
| **Staff** | Shop assistants, tailors | POS, orders, appointments, alteration and bespoke jobs, stock view and adjustments, measurements. **No revenue, no delete, no product price changes, no staff management, no activity log** |
| **Rider** (not a login) | Accra dispatch riders | Recorded on the order; customers get rider name and phone |

Permission matrix: [Technical requirements § 6](02-technical-requirements.md#6-authorization-rbac).

## 5. Features and requirements

Priority: **P0** = launch blocker, **P1** = launch target, **P2** = soon after launch.

### 5.1 Storefront: shopping

| ID | Requirement | Priority |
|---|---|---|
| S-01 | **Home**: hero (current look or campaign), new arrivals, shop by category, "complete the look" feature, services band (bespoke · alterations · weddings), real customer and wedding posts, visit-the-shop block (map, hours), newsletter | P0 |
| S-02 | **Shop / catalogue**: filter by category, size, colour, style (single/double-breasted, two/three-piece, tuxedo), price, in stock; sort new / price | P0 |
| S-03 | **Category pages**: Suits, Tuxedos, Shirts, Ties & accessories, Knitwear, Outerwear (final list TBC) | P0 |
| S-04 | **Product page**: gallery, size selector showing which sizes are in stock, size guide (EU size → chest measurement), details (fabric, fit, lapel, pieces), "adjustments at our shop" note, related items | P0 |
| S-05 | **Complete the look**: a suit page shows the shirt and tie it was styled with; one tap adds the whole look (each item in its own size); each item is still its own line and stock | P0 |
| S-06 | **Bag** (drawer + page): edit size/qty, remove, subtotal, delivery estimate | P0 |
| S-07 | **Checkout**, guest by default: contact (phone required), delivery (Accra rider / regional courier / pickup at Dansoman), address with landmark, payment (MoMo, card, pay on delivery where allowed), discount code, optional "I'll need adjustments" note | P0 |
| S-08 | **Payments** via Paystack: MTN MoMo, Telecel Cash, AirtelTigo Money, Visa/Mastercard, GH₵ | P0 |
| S-09 | **Pay on delivery**: Accra rider orders only, owner-set max value, can be switched off | P0 |
| S-10 | **Confirmation** page + SMS/WhatsApp + email | P0 |
| S-11 | **Order tracking** by order number + phone, no login | P0 |
| S-12 | **Search** with typo tolerance (title, colour, style, category) | P1 |
| S-13 | **Back-in-stock alerts** per size | P1 |
| S-14 | **Customer accounts**: phone/email one-time code, orders, addresses, appointments, jobs | P1 |
| S-15 | **Wishlist** | P2 |
| S-16 | **Static pages**: About, Visit us (map, hours, directions from Sahara bus stop), Contact, FAQ, Delivery, Returns & exchanges, Fit guarantee, Privacy, Terms | P0 |
| S-17 | **WhatsApp button** on every page, prefilled with the product or page | P0 |
| S-18 | **Cookie consent** (only non-essential analytics gated) | P0 |
| S-19 | **SEO**: server-rendered, product structured data, local business data, Open Graph images for WhatsApp/Instagram shares, sitemap | P0 |
| S-20 | **Reviews**: verified purchase only, moderated | P2 |

### 5.2 Storefront: services

| ID | Requirement | Priority |
|---|---|---|
| V-01 | **Book an alteration**: what garment, bought here or elsewhere, what needs doing (from the owner's list), preferred drop-off date/time slot, phone. Prices shown "from GH₵ X" if the owner publishes them (TBC) | P0 |
| V-02 | **Book a bespoke consultation**: occasion, date needed by, style notes, optional reference photos, slot. Explains the process (steps and typical time, TBC) | P0 |
| V-03 | **Weddings & groups**: enquiry with wedding date, party size, colours/style, then a group fitting slot | P1 |
| V-04 | **Appointment slots** from owner-set shop hours and capacity per slot; confirmation and reminder by SMS/WhatsApp; reschedule/cancel by link | P0 |
| V-05 | **Job status** for alterations and bespoke: customer can check status by job number + phone (like order tracking) and gets SMS when ready | P1 |
| V-06 | **Bespoke payments**: pay deposit and balance online by a payment link sent from the admin | P1 |
| V-07 | **Group page**: organiser shares a link; each groomsman picks size or books measurement; organiser sees who's done (P2) | P2 |

### 5.3 Admin dashboard

| ID | Requirement | Priority |
|---|---|---|
| A-01 | **Sign-in**: email + password + authenticator 2FA (mandatory for owner; default on for staff) | P0 |
| A-02 | **Overview (owner)**: revenue today/7d/30d (goods vs services), orders, AOV, online vs shop split, top products, sizes running low, today's appointments, jobs due | P0 |
| A-02b | **Overview (staff)**: today's appointments, jobs due/overdue, orders to action, low stock. No money totals | P0 |
| A-03 | **Products**: title, description, category, style attributes, size system, images, variants (size × colour), SKU, barcode, price, compare-at, cost (owner only), status | P0 |
| A-04 | **Looks**: build a look from a suit + shirt + tie (+ more), used for "complete the look" | P0 |
| A-05 | **Archive instead of delete** for anything with history; hard delete only for never-sold drafts, owner only | P0 |
| A-06 | **Inventory**: stock per size, adjust with reason, history, low-stock threshold | P0 |
| A-07 | **Orders**: list, detail, fulfilment steps, rider, courier + waybill, pickup, cancel (restock), refund (owner) | P0 |
| A-08 | **Appointments**: calendar/day list, create walk-in or phone bookings, confirm/reschedule/cancel/no-show, shop hours and slot capacity (owner) | P0 |
| A-09 | **Alteration jobs**: intake (customer, garment, work items from price list, due date, tag number), status board (received → in progress → ready → collected), payment on collection via POS | P0 |
| A-10 | **Alteration price list** (owner): work items with prices; staff pick from the list | P0 |
| A-11 | **Bespoke jobs**: customer, measurements, fabric/style spec, stages (configurable, TBC), fitting appointments, deposit/balance, due date | P1 |
| A-12 | **Measurements**: per-customer measurement profiles with history (who measured, when) | P1 |
| A-13 | **Events/groups**: a wedding with its date, organiser, members, linked orders/jobs/appointments | P1 |
| A-14 | **POS** (5.4) | P0 |
| A-15 | **Delivery settings**: Accra zones and fees, regional fees, pickup, pay-on-delivery rules; riders | P0 |
| A-16 | **Staff management** (owner) | P0 |
| A-17 | **Activity log** (owner): append-only, filter, export | P0 |
| A-18 | **Discounts** (owner): codes with limits | P1 |
| A-19 | **Customers**: list, detail (orders, jobs, measurements, appointments; lifetime spend owner only), notes | P1 |
| A-20 | **Reports** (owner): sales by day/channel/product/size/category, services income, job turnaround, inventory valuation, CSV | P1 |
| A-21 | **Content**: home sections, real customer posts (embed with permission), wedding credits, policies, FAQ | P1 |
| A-22 | **Settings**: store details, hours, WhatsApp number, notification templates | P1 |

### 5.4 Shop POS

| ID | Requirement | Priority |
|---|---|---|
| P-01 | PWA in the admin app for phone/tablet | P0 |
| P-02 | Find by search, category, barcode scan | P0 |
| P-03 | Sell goods: pick size, see stock, add the full look in one tap | P0 |
| P-04 | Sell services: take payment for an alteration job or a bespoke deposit/balance by job number | P0 |
| P-05 | Payments: cash with change, MoMo via Paystack prompt or manual reference, card via external terminal reference; split payments (e.g. part cash, part MoMo) | P0 |
| P-06 | Receipt on screen, SMS/WhatsApp, optional 80mm print | P1 |
| P-07 | Offline mode: keep selling, queue, sync, flag oversells | P1 |
| P-08 | Shift open/close with cash count (staff see difference only) | P1 |
| P-09 | Returns/exchanges at the counter (very common for size swaps) | P0 |

## 6. Key business rules

1. **Money** in pesewas, GHS. Shown as `GH₵ 1,200`.
2. **The server is the only source of prices, discounts, delivery fees, service prices and totals.**
3. **Stock**: per variant (design × colour × size), `available = on_hand − reserved`. Online checkout reserves for 10 minutes; payment converts; expiry releases.
4. **Looks** are a merchandising link, not a bundle with its own stock. Each item is checked and reserved separately. If one item in a look is out in the chosen size, the rest can still be added, and the customer is told which one is missing. Bundle discounts: none unless the owner sets one (TBC, Q5).
5. **Size swaps**: an exchange for another size of the same item is a return + sale in one transaction, with stock moving both ways and no money changing hands when prices match.
6. **Alterations on goods bought here**: whether they're free, and up to what, is the owner's policy (TBC, Q3). The system supports a per-item "included" flag (price 0) and paid work items.
7. **Alteration jobs** move `booked → received → in_progress → ready → collected`, or `cancelled`. Payment is taken at collection (or upfront if the owner chooses). A job not collected within N days (setting) triggers reminders.
8. **Bespoke jobs** move through owner-configurable stages; the default set is `consultation → measured → deposit_paid → in_production → fitting → final_adjustments → ready → collected`. Production doesn't start until the deposit is recorded (deposit % is a setting, TBC). Balance is due before collection.
9. **Appointments** come from shop hours × slot length × capacity per type. Online bookings can't overbook a slot (guarded insert, like stock).
10. **Pay on delivery**: Accra rider only, up to an owner-set value (default GH₵ 2,000, TBC), can be switched off or blocked per phone.
11. **Order lifecycle**: payment `pending → paid | failed | refunded | partially_refunded`, `cod_pending → paid`; fulfilment `unfulfilled → packed → out_for_delivery | shipped | ready_for_pickup → delivered | collected`, or `cancelled`, `returned`.
12. **Nothing with history is deleted.** The activity log can't be edited by anyone.
13. **One discount code per order** in v1.
14. **Measurements are personal data.** Stored only for customers with a bespoke or alteration job, visible to staff and owner, exportable and deletable on request.

## 7. Success metrics (first 90 days)

| Metric | Target |
|---|---|
| Online orders placed on the site (vs DM) | ≥ 50% |
| Bag → paid conversion | ≥ 30% |
| Online orders containing 2+ items of a look | ≥ 40% |
| Appointments booked online | ≥ 50% of all bookings |
| Jobs collected late because nobody knew they were ready | 0 |
| Mobile LCP (p75) | ≤ 2.5 s |
| Online oversells | 0 |
| Owner sign-ins with 2FA | 100% |

## 8. Release scope

- **Launch (v1.0)**: all P0, plus A-11/A-12 bespoke and measurements, P-07 offline POS, S-14 accounts if time allows.
- **v1.1**: remaining P1 (events/groups, bespoke payment links, job status page, reports).
- **v1.2+**: P2 (group page, wishlist, reviews), rental if wanted.

## 9. Assumptions

- About 100 designs and 700 variants in year one; small stock per size (often 1–3).
- One shop, one stock location, Dansoman.
- Trousers come with the jacket in the matching size and are adjusted at the shop (TBC, Q2).
- Paystack Ghana business account (owner to open/verify).
- Owner can supply studio-quality product photos (their reels show the mannequin set-up) and the logo as a vector.

## 10. Open questions (owner)

| # | Question | Affects |
|---|---|---|
| Q1 | Bespoke process: measurements, number of fittings, deposit %, typical time, price range | Bespoke stages, V-02 copy, deposit setting |
| Q2 | Are suit trousers sold only with the jacket? Separate trouser sizes (drop) or adjusted in-shop? | Variant model, size guide |
| Q3 | Fit guarantee terms: free adjustments on suits bought here? Which work and for how long? | Alteration pricing, policy page |
| Q4 | Alteration price list (hem, waist, sleeves, taper…) and turnaround times | A-10 seed, V-01 |
| Q5 | Any discount for buying the full look? | Pricing rules |
| Q6 | Shirt sizing: collar size, S–XL, or both? | Size systems |
| Q7 | Domain: re-register `suitupgh.com` or use another? Who held it? | Deployment, email |
| Q8 | Shop hours, slot length, how many people can be served at once | Appointment settings |
| Q9 | Accra delivery zones/fees; regional courier and fees; pay-on-delivery limit | Delivery seed |
| Q10 | Returns/exchange policy (window, condition, worn/altered items) | Policies, POS returns |
| Q11 | Do they rent suits or want to? | Scope |
| Q12 | Permission to show customer posts, creator reviews and wedding photos | Proof sections |
| Q13 | Shop hardware: tablet/phone, barcode scanner, receipt printer; do items have barcodes? | POS build |
| Q14 | Business and Data Protection Commission registration status | Compliance |

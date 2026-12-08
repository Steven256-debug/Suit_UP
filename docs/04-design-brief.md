# Suit UP Ghana: Design Brief

| | |
|---|---|
| Status | Draft v1.0, 2026-12-08 |
| Direction | **"Cut"**: classic tailoring, calm ivory frame, ink type, one oxblood signal |
| Reads with | [PRD](01-prd.md) · [App flow](03-app-flow.md) |

> **Decision note.** This direction was set by the developer from Suit UP's public Instagram, without owner input. The owner hasn't seen or approved it. Treat it as the working direction, and get sign-off (ideally from 2–3 mockups) before building the storefront UI (Implementation plan, Phase 4).

---

## 1. The brand, as it shows itself

- **Who:** a Dansoman, Accra suit shop: ready-to-wear suits and tuxedos, bespoke tailoring, alterations. Trusted for weddings.
- **Voice:** polished, classic, confident, short. Their own lines: *"Elegance, cut to precision."* · *"Peak lapel, peak elegance."* · *"Pinstripes with presence."* · *"A little more precision, and a whole lot of craftsmanship. That's the beauty of bespoke."*
- **Product:** double-breasted and three-piece suits, peak lapels, pinstripes, velvet and patterned tuxedos, in earthy browns, sand, caramel, greys, navy, black and white.
- **Logo:** black circle, "SUIT UP!" in white with a small mark above. Simple and graphic.
- **Photography today:** suits on mannequins in the shop, reels walking through the rails, real grooms and customers, wedding-day photos by vendors.
- **Proof:** creators' own review reels, wedding planners crediting "Groom's suit — @_suitupgh". Real, specific, checkable.

## 2. The idea

**Show the cut.** A suit is bought on how it's cut and how it fits. The site is calm, warm and precise, like a well-run fitting room: ivory walls, black type, clean measured lines. It gets out of the way of the fabric and the tailoring. Size and fit information is treated as part of the design, not small print.

Contrast with the reference build: where a streetwear store is a loud black frame, Suit UP is a quiet light room. Sizes, measurements and prices are set clearly enough that nobody needs to DM to ask.

## 3. Principles

1. **The suit leads.** Large, sharp product photos at 4:5. Detail shots (lapel, buttons, pinstripe, lining) count as much as the full view.
2. **Fit is first-class.** Size availability, the size guide, and "adjustments at our shop" sit next to the price, not in an accordion.
3. **One signal colour.** Oxblood marks only: primary action, bag count, focus, "low stock". Everything else is ink on ivory.
4. **Measured, not decorated.** Hairline rules, a strict grid, generous margins. No gradients, glows, glass, shadows-for-show, or gold foil effects.
5. **Fast on a phone.** Every choice survives a mid-range Android on 3G.
6. **Real or nothing.** Only real customer posts, real wedding credits, real prices. Empty states over invented proof.

## 4. Visual system

### 4.1 Colour tokens

| Token | Value | Use |
|---|---|---|
| `--color-paper` | `#F5F1EA` | Page background (ivory) |
| `--color-surface` | `#FFFFFF` | Inputs, cards that need lift, drawers |
| `--color-raised` | `#ECE6DC` | Hover, image placeholders, section bands |
| `--color-line` | `#DDD5C8` | Hairlines, grid, borders |
| `--color-line-strong` | `#B3AA9C` | Input borders, dividers that must be seen |
| `--color-ink` | `#141414` | Primary text, logo, dark bands (footer, services) |
| `--color-ink-muted` | `#5C574F` | Secondary text (≥ 4.5:1 on paper) |
| `--color-signal` | `#6B1E28` | Oxblood: primary button, bag count, focus ring, low stock |
| `--color-signal-ink` | `#F5F1EA` | Text on signal |
| `--color-success` | `#2F6B3F` | In stock, paid, ready |
| `--color-danger` | `#B3261E` | Errors, sold out |

Dark bands (ink background, paper text) are used sparingly for the services band and footer. Admin has the same tokens with a dark mode.

### 4.2 Typography

| Role | Typeface | Notes |
|---|---|---|
| Display / headings | **Bodoni Moda** (variable, 500–700) **(call)** | High contrast, tailoring and fashion feel. Sentence case. Large sizes only (≥ 28 px) |
| Body / UI | **Hanken Grotesk** (400–600) **(call)** | 16 px minimum body; sentence case for nav, labels, buttons |
| Numbers | Hanken Grotesk with `font-variant-numeric: tabular-nums` | Prices, sizes, measurements, order and job numbers line up |

Scale (fluid `clamp`): 12 · 14 · 16 · 18 · 22 · 28 · 36 · 48 · 64 · 80. Hero headline ≤ 6 words.
Rules: one weight and colour per heading; no italic word inside a roman headline; no tracked-out small-caps labels.

### 4.3 Layout
- 12-column grid, max container 1440 px; 16 px mobile margins, 40 px desktop.
- Product grid: 2 columns mobile, 3 tablet, 4 desktop; 4:5 images.
- Spacing: 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 · 96 · 128.
- Radius: 2 px storefront (crisp, not sharp-edged); 6 px admin.
- Hairline rules separate sections instead of boxes and cards.

### 4.4 Imagery
- **Product:** same backdrop, same light, front / back / detail / on-body, 4:5, ≥ 1600 px. The shop's mannequin set-up is fine if it's consistent (one backdrop, straight-on, centred).
- **Looks:** the full outfit (suit + shirt + tie) on a person or mannequin, with each piece shoppable.
- **Weddings and customers:** real photos only, credited to the photographer, with permission (PRD Q12).
- No filters or colour grading. Fabric colour must be true; earthy tones are the product.
- Alt text required on every image (enforced in admin).

### 4.5 Icons and motion
- Lucide, 1.5 px stroke. No emoji as icons.
- Motion 150–250 ms, `cubic-bezier(.2,.8,.2,1)`: image fade-in, bag drawer, size button press, size guide sheet. `transform`/`opacity` only; `prefers-reduced-motion` respected; content visible without JS.

## 5. Key screens

### 5.1 Home (mobile first)

```
┌──────────────────────────────┐
│ (SUIT UP!)   Shop  Bespoke  🔍 Bag 1 │
├──────────────────────────────┤
│ [ full-width suit photo ]    │
│ Elegance, cut to precision.  │  ← Bodoni, ink
│ [ Shop suits ]  Book bespoke │  ← oxblood button + text link
├──────────────────────────────┤
│ New in                       │
│ ┌────┐ ┌────┐                │
│ │    │ │    │  Grey double-breasted   GH₵ 1,200 │
│ └────┘ └────┘  Sizes 46–58               │
├──────────────────────────────┤
│ Shop by: Suits · Tuxedos · Shirts · Ties · Knitwear │
├──────────────────────────────┤
│ Complete the look            │  ← look photo + 3 items, "Add the full look"
├──────────────────────────────┤
│ ███ Bespoke · Alterations · Weddings ███ │  ← ink band, 3 links to booking
├──────────────────────────────┤
│ Worn on the day              │  ← real wedding credits / customer posts
├──────────────────────────────┤
│ Visit the shop               │  ← Dansoman, Sahara bus stop · hours · Directions
│ Newsletter · Footer          │
└──────────────────────────────┘
```

### 5.2 Product page
- Gallery first (swipe on mobile; thumbnails + zoom on desktop).
- Title, price, style line ("Double-breasted · Peak lapel · Two-piece").
- **Size row**: 44 46 48 50 52 54 56 58 as buttons; out-of-stock struck through with "Notify me"; "Only 1 left in 50" in oxblood.
- "Find your size" opens the size guide sheet (EU size ↔ chest cm/in, how to measure, "Still unsure? WhatsApp us" prefilled).
- Fit note beside Add to bag: "Need it adjusted? We do it at our Dansoman shop." (wording per policy, TBC).
- **Complete the look** block: shirt and tie with their own size pickers, [Add the full look].
- Details: fabric, pieces, lapel, fit, care. Delivery & returns.

### 5.3 Booking (alteration / bespoke)
One question per step on mobile, progress as "Step 2 of 4". Slot picker: days as a horizontal strip, times as large buttons; full slots greyed out. Confirmation screen repeats date, time, address and what to bring ("Bring the suit and the shoes you'll wear").

### 5.4 Checkout
One column on mobile, summary collapsed at top, sections 1–4, 48 px inputs, MoMo network logos, trust line: "Payments secured by Paystack. We never see your card or PIN." Pickup option shows the shop address and lets them book a fitting.

## 6. Admin and POS look
- Same tokens; **light by default** (bright shop), dark mode toggle.
- Compact tables (40 px rows), sticky headers, filter chips.
- Status colours: paid/ready (success), pending (muted), needs action/overdue (signal), cancelled/refunded (danger outline).
- **Jobs board**: columns by status, cards show job number, customer, garment, due date (overdue in signal).
- **Day view** for appointments: time rail, type colour as a thin left rule (not filled blocks).
- **POS**: ≥ 56 px touch targets, product tiles with photo, size sheet with stock per size, [Add full look], large [Charge GH₵ 1,580] button, [Collect job] entry.
- Money columns right-aligned, tabular numbers. Staff views don't render financial columns at all.

## 7. Copy voice

| Do | Don't |
|---|---|
| Short and assured: "Peak lapel, peak elegance." | Filler: "Discover our premium curated collection." |
| Practical fit help: "Size 50 fits a 100 cm chest." | Vague: "True to size." |
| Ghana-real: "Pay with MoMo", "GH₵", "Sahara bus stop, Dansoman", "landmark" | US-isms: "zip code", "$" |
| Their real lines and real credits | "Trusted by 10,000+ gentlemen", invented ratings |

Microcopy:
- Add to bag → "Added. Bag (2)"
- Full look partly unavailable → "Added the suit and tie. The shirt is sold out in 16. Pick another size?"
- Sold out → "Sold out in 50. We'll tell you if it's back."
- MoMo waiting → "Approve the payment on your phone. Keep this page open."
- Job ready SMS → "Suit UP: your suit (SU-J-4821) is ready. Collect at Dansoman, Sahara bus stop, Mon–Sat."

## 8. Tooling: Hallmark
Use `/hallmark` for storefront pages as a **custom** direction with this brief. Keep Hallmark's Floor and its `sloplint --render` sweep. This brief wins on colour, type and voice; Hallmark's Floor wins on accessibility and anti-slop rules. Supply real material: product photos, the logo SVG, the real lines above.

## 9. Assets needed from the owner

| Asset | Format | Status |
|---|---|---|
| Logo | SVG (dark + light) | Needed |
| Product photos (4 angles per design, consistent backdrop) | JPG/PNG ≥ 1600 px | Needed (reels show the set-up exists) |
| Look photos (full outfit) | JPG ≥ 1600 px | Needed |
| Wedding/customer photos + permission + photographer credit | Originals + written OK | Needed (PRD Q12) |
| Size charts (jacket, shirt, trousers) | Table | Needed (PRD Q2, Q6) |
| Alteration price list + turnaround | Table | Needed (PRD Q4) |
| Bespoke process description | Text | Needed (PRD Q1) |
| Shop hours, map pin, photo of the shopfront | Text + photo | Needed |
| Brand story (3–5 sentences) | Text | Needed |

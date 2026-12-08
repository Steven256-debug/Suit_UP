# Suit UP Ghana: Backend Schema Document

| | |
|---|---|
| Status | Draft v1.0, 2026-12-08 |
| Database | PostgreSQL 16+ (Neon), Drizzle ORM |
| Reads with | [Technical requirements](02-technical-requirements.md) · [App flow](03-app-flow.md) |

---

## 1. Conventions

- **Primary keys:** `uuid` (UUIDv7, time-ordered), column `id`. Generated in app (`uuidv7()`), default in DB as fallback.
- **Public identifiers:** human-friendly, non-sequential (`order_number` `SU-7K3QX9`, Crockford base32). Never expose UUIDs in customer URLs where a number exists.
- **Money:** `integer` pesewas (`price_pesewas`, `total_pesewas`), currency fixed `'GHS'` stored on orders/payments for future-proofing. Never floats.
- **Timestamps:** `timestamptz`, UTC. Every table has `created_at`; mutable tables have `updated_at` (trigger or ORM hook).
- **Soft delete / archive:** `archived_at timestamptz null` on catalog and people tables. Orders are never deleted.
- **Enums:** Postgres enums via `pgEnum` for closed sets listed below.
- **Naming:** `snake_case` tables (plural) and columns; FK columns `<entity>_id`; indexes `idx_<table>_<cols>`; uniques `uq_<table>_<cols>`.
- **Multi-location ready:** inventory keyed by `(location_id, variant_id)` with one seeded location `shop-main` in v1.

## 2. Entity overview

```
                 categories ─┐
                             │
 looks ──< look_items >─────────────────── products ──< product_images
                                           │         └──< product_variants ───< inventory_levels >── locations
                                           │                    │                     │
                                           │                    ├──< inventory_movements
                                           │                    ├──< stock_reservations
                                           │                    ├──< back_in_stock_requests
                                           │                    └──< oversell_alerts
customers ──< customer_addresses           │
   │  └──< wishlist_items >────────────────┘
   │
   └──< orders ──< order_items >── product_variants
           ├──< payments ──< refunds
           ├──< order_events (timeline)
           ├── delivery (method, zone/region, rider, courier, waybill)
           ├── discount_codes (via discount_redemptions)
           └── pos_shifts (for POS orders)

customers ──< appointments >── appointment_types        shop_hours · shop_closures
   ├──< alteration_jobs ──< alteration_job_items >── alteration_work_items (price list)
   ├──< bespoke_jobs ──< bespoke_job_events            bespoke_stages (config) · fabrics
   ├──< measurement_profiles
   └──< event_members >── events (weddings & groups)
payments → orders | alteration_jobs | bespoke_jobs  (exactly one)
private_files (measurement / reference photos)

staff_users ──< staff_sessions, staff_two_factors          riders     delivery_zones   delivery_regions
audit_logs (append-only, hash chained)      notifications      webhook_events     idempotency_keys
newsletter_subscribers    settings
```

## 3. Enums

```ts
role:                 'owner' | 'staff'
product_status:       'draft' | 'active' | 'scheduled' | 'archived'
sales_channel:        'online' | 'pos'
payment_status:       'pending' | 'paid' | 'failed' | 'cod_pending' | 'refused' | 'partially_refunded' | 'refunded'
fulfilment_status:    'unfulfilled' | 'packed' | 'out_for_delivery' | 'shipped' | 'ready_for_pickup'
                      | 'delivered' | 'collected' | 'cancelled' | 'returned'
order_flag:           'none' | 'needs_attention'
delivery_method:      'accra_rider' | 'regional_courier' | 'pickup' | 'in_store'
payment_method:       'momo' | 'card' | 'cash' | 'cod_cash' | 'cod_momo' | 'manual_momo' | 'external_card'
payment_provider:     'paystack' | 'manual'
movement_reason:      'opening_stock' | 'received' | 'sale_online' | 'sale_pos' | 'cancel_restock' | 'return_restock'
                      | 'exchange_in' | 'exchange_out' | 'damaged' | 'recount' | 'loss' | 'other'
reservation_status:   'active' | 'converted' | 'released' | 'expired'
discount_type:        'percent' | 'fixed' | 'free_delivery'
size_system:          'eu_jacket' | 'shirt_collar' | 'alpha' | 'waist' | 'one_size'
appointment_kind:     'alteration_dropoff' | 'bespoke_consultation' | 'fitting' | 'group_fitting' | 'collection'
appointment_status:   'booked' | 'confirmed' | 'arrived' | 'completed' | 'cancelled' | 'rescheduled' | 'no_show'
alteration_status:    'booked' | 'received' | 'in_progress' | 'ready' | 'collected' | 'cancelled'
job_payment_state:    'unpaid' | 'part_paid' | 'paid' | 'not_required'
event_status:         'enquiry' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled'
shift_status:         'open' | 'closed'
notification_channel: 'sms' | 'whatsapp' | 'email'
notification_status:  'queued' | 'sent' | 'failed' | 'delivered'
actor_type:           'staff' | 'customer' | 'system' | 'webhook'
```

## 4. Tables

Types are Postgres; `!` = NOT NULL; `→` = foreign key.

### 4.1 Identity and access

**staff_users** (Better Auth "user" model for the admin app, renamed)
| Column | Type | Notes |
|---|---|---|
| id | uuid ! PK | |
| name | text ! | |
| email | citext ! unique | |
| email_verified | boolean ! default false | |
| role | role ! default 'staff' | |
| two_factor_enabled | boolean ! default false | |
| two_factor_required | boolean ! default true | |
| failed_login_count | int ! default 0 | |
| locked_until | timestamptz | |
| deactivated_at | timestamptz | deactivated staff cannot sign in; sessions revoked |
| created_at, updated_at | timestamptz ! | |

**staff_accounts** (Better Auth credential storage: password hash, argon2id/scrypt), **staff_sessions** (`id, staff_user_id →, token_hash unique, expires_at, ip, user_agent, device_label, last_seen_at, revoked_at`), **staff_two_factors** (`staff_user_id →, secret (encrypted), backup_codes (hashed)`), **staff_invites** (`id, email, role, token_hash unique, invited_by →staff_users, expires_at, accepted_at`).

**customers** (Better Auth "user" model for the storefront)
| Column | Type | Notes |
|---|---|---|
| id | uuid ! PK | |
| phone | text unique | E.164 `+233…`; verified via OTP |
| phone_verified_at | timestamptz | |
| email | citext unique | optional |
| email_verified_at | timestamptz | |
| name | text | |
| marketing_sms_opt_in | boolean ! default false | separate consents (Act 843) |
| marketing_email_opt_in | boolean ! default false | |
| cod_blocked | boolean ! default false | set after refused COD |
| notes | text | staff-visible |
| archived_at | timestamptz | anonymisation on deletion request |
| created_at, updated_at | | |

Index: `uq_customers_phone`, `uq_customers_email`.

**customer_sessions**, **customer_verifications** (OTP: `identifier, code_hash, expires_at, attempts, consumed_at`), per Better Auth.

**customer_addresses**: `id, customer_id →, label, recipient_name, phone, region, city, area, delivery_zone_id → null, street, landmark, ghana_post_gps, is_default, created_at`.

### 4.2 Catalog

**categories**: `id, name, slug unique, sort_order, archived_at`.

**products**
| Column | Type | Notes |
|---|---|---|
| id | uuid ! PK | |
| code | text ! unique | display code `S-014` |
| title | text ! | |
| slug | text ! unique | |
| description_html | text | sanitized server-side |
| category_id | → categories ! | |
| size_system | size_system ! | which size chart applies |
| breasting | text | 'single' \| 'double' (suits, tuxedos) |
| pieces | int | 2 or 3 (suits) |
| lapel | text | 'notch' \| 'peak' \| 'shawl' |
| fit | text | 'slim' \| 'regular' \| 'classic' |
| fabric | text | e.g. 'wool blend', 'velvet' |
| colour_family | text | for filters ('grey', 'brown', 'navy'…) |
| status | product_status ! default 'draft' | |
| publish_at | timestamptz | for scheduled launches |
| needs_price | boolean ! default false | true when staff created without price |
| seo_title, seo_description | text | |
| tags | text[] ! default '{}' | |
| search_vector | tsvector | generated from title, code, tags, category; GIN index |
| archived_at | timestamptz | |
| created_by | → staff_users | |
| created_at, updated_at | | |

Indexes: `idx_products_status_publish_at`, GIN `search_vector`, trigram on `title`.

**product_images**: `id, product_id →, variant_colour text null` (image for a colour), `url, blob_key, width, height, alt ! , sort_order, created_at`.

**product_variants**
| Column | Type | Notes |
|---|---|---|
| id | uuid ! PK | |
| product_id | → products ! | |
| sku | text ! unique | `SU-SUI-GRY-DB-50` |
| barcode | text unique | EAN-13/Code128; generated if missing |
| size | text ! | per size system: `50`, `16.5`, `M`, `34` |
| size_sort | int ! | numeric order for display |
| colour | text ! | |
| colour_hex | text | swatch |
| price_pesewas | int ! check ≥ 0 | owner-only edit |
| compare_at_pesewas | int | |
| cost_pesewas | int | owner-only read |
| low_stock_threshold | int ! default 2 | |
| sort_order | int ! | |
| archived_at | timestamptz | |
| created_at, updated_at | | |

Unique: `(product_id, size, colour)`.

**looks** `id, title ('Grey double-breasted, white shirt, burgundy tie'), slug unique, hero_image_url, anchor_product_id → products (the suit), is_featured, sort_order, archived_at, created_at`.
**look_items** `(look_id, product_id) PK, role ('suit'|'shirt'|'tie'|'accessory'|'other'), sort_order`. A look links products; it has no price or stock of its own (PRD rule 4).

**size_charts** `id, size_system, size, chest_cm, chest_in, notes` (drives the size guide; owner-editable).

### 4.3 Inventory

**locations**: `id, name, code unique ('shop-main'), address`.

**inventory_levels**
| Column | Type | Notes |
|---|---|---|
| location_id | → locations ! | |
| variant_id | → product_variants ! | |
| on_hand | int ! default 0 | may go negative only via offline POS sync (oversell) |
| reserved | int ! default 0 check ≥ 0 | |
| updated_at | timestamptz ! | |
| PK | (location_id, variant_id) | |

`available = on_hand - reserved` (computed in queries; a view `v_variant_stock` exposes it).

**inventory_movements** (ledger; append-only by convention + grants)
| Column | Type | Notes |
|---|---|---|
| id | uuid ! PK | |
| location_id, variant_id | → ! | |
| delta | int ! | + in, − out |
| on_hand_before, on_hand_after | int ! | |
| reason | movement_reason ! | |
| note | text | |
| order_id | → orders | for sales/cancels/returns |
| actor_type | actor_type ! | |
| actor_id | uuid | staff/customer id |
| created_at | timestamptz ! | |

Index: `(variant_id, created_at desc)`.

**stock_reservations**: `id, variant_id →, location_id →, order_id →, qty int ! check > 0, status reservation_status !, expires_at timestamptz null (null = COD hold), created_at, resolved_at`. Index `(status, expires_at)`.

**oversell_alerts**: `id, variant_id →, location_id →, shortfall int !, source ('pos_offline_sync'|'late_payment'), order_id →, resolved_by → staff_users, resolved_at, note, created_at`.

**back_in_stock_requests**: `id, variant_id →, customer_id → null, phone, email, channel, consent_at !, notified_at, created_at`. Unique partial `(variant_id, phone) where notified_at is null`.

### 4.4 Cart and checkout

**carts**: `id, customer_id → null, session_token_hash unique, discount_code_id → null, created_at, updated_at, expires_at`.
**cart_items**: `id, cart_id →, variant_id →, qty int ! check 1..10, added_at`. Unique `(cart_id, variant_id)`.

(Carts store intent only; prices are always recomputed from variants at read time.)

### 4.5 Orders

**orders**
| Column | Type | Notes |
|---|---|---|
| id | uuid ! PK | |
| order_number | text ! unique | `SU-7K3QX9` |
| channel | sales_channel ! | |
| customer_id | → customers | null for guest |
| contact_name | text ! | snapshot |
| contact_phone | text ! | snapshot, E.164 |
| contact_email | citext | |
| payment_status | payment_status ! | |
| fulfilment_status | fulfilment_status ! | |
| flag | order_flag ! default 'none' | |
| delivery_method | delivery_method ! | |
| delivery_zone_id | → delivery_zones | Accra rider |
| delivery_region_id | → delivery_regions | regional courier |
| shipping_address | jsonb | snapshot {recipient, phone, region, city, area, street, landmark, gps} |
| rider_id | → riders | |
| courier_name | text | |
| waybill_number | text | |
| subtotal_pesewas | int ! | Σ line totals |
| discount_pesewas | int ! default 0 | |
| delivery_fee_pesewas | int ! default 0 | |
| total_pesewas | int ! | subtotal − discount + delivery |
| currency | char(3) ! default 'GHS' | |
| discount_code_id | → discount_codes | |
| pos_shift_id | → pos_shifts | POS only |
| pos_client_sale_id | uuid unique | idempotency for POS sync |
| created_by_staff_id | → staff_users | POS / manual orders |
| customer_note | text | |
| cancel_reason | text | |
| placed_at | timestamptz ! | |
| paid_at, fulfilled_at, cancelled_at | timestamptz | |
| tracking_token_hash | text | for signed confirmation URL |
| created_at, updated_at | | |

Indexes: `(payment_status, fulfilment_status, placed_at desc)`, `(channel, placed_at)`, `(contact_phone)`, `(customer_id)`.
Checks: `total_pesewas = subtotal_pesewas - discount_pesewas + delivery_fee_pesewas`, all ≥ 0.

**order_items**: `id, order_id →, variant_id →, product_title (snapshot), variant_label (snapshot "Black / M"), sku (snapshot), unit_price_pesewas, qty, line_discount_pesewas, line_total_pesewas, cost_pesewas_snapshot (owner reporting), returned_qty int default 0`.

**order_events** (customer-facing timeline + internal): `id, order_id →, type (e.g. 'payment.paid','fulfilment.packed','rider.assigned','note'), payload jsonb, visible_to_customer boolean, actor_type, actor_id, created_at`.

### 4.6 Payments

**payments**
| Column | Type | Notes |
|---|---|---|
| id | uuid ! PK | |
| order_id | → orders | exactly one of order_id / alteration_job_id / bespoke_job_id (check constraint) |
| alteration_job_id | → alteration_jobs | |
| bespoke_job_id | → bespoke_jobs | |
| purpose | text ! | 'order' \| 'alteration' \| 'bespoke_deposit' \| 'bespoke_balance' |
| pos_shift_id | → pos_shifts | when taken at the counter |
| provider | payment_provider ! | |
| method | payment_method ! | |
| reference | text ! unique | our reference sent to Paystack |
| provider_transaction_id | text | Paystack id |
| amount_pesewas | int ! | |
| currency | char(3) ! | |
| status | 'initialized'\|'success'\|'failed'\|'abandoned' ! | |
| verified | boolean ! default false | true after webhook/verify match |
| channel_detail | text | e.g. 'mtn', 'visa' (no card numbers) |
| manual_reference | text | for manual MoMo/external card |
| failure_reason | text | |
| raw_verification | jsonb | sanitized |
| created_at, updated_at | | |

**refunds**: `id, payment_id →, order_id →, amount_pesewas, reason, method, provider_refund_id, status ('pending'|'processed'|'failed'), restocked boolean, created_by → staff_users, created_at, processed_at`.

**webhook_events**: `id, provider, event_id text, event_type, signature_valid boolean, payload jsonb, received_at, processed_at, processing_error`. Unique `(provider, event_id)`.

**idempotency_keys**: `key text PK, scope text, request_hash, response jsonb, created_at, expires_at` (checkout init, refunds, POS sync).

### 4.7 Delivery

**delivery_zones** (Accra): `id, name ('East Legon'), area_keywords text[], fee_pesewas, eta_text ('Same day'), cod_allowed boolean, active, sort_order`.
**delivery_regions** (regional courier): `id, region ('Ashanti'), fee_pesewas, eta_text ('1–3 days'), active`.
**riders**: `id, name, phone, active, created_at`.
**settings**: `key text PK, value jsonb, updated_by, updated_at` (e.g. `cod.max_order_pesewas` (default 200000, TBC), `cod.enabled`, `bespoke.deposit_percent`, `jobs.uncollected_reminder_days`, `appointments.booking_horizon_days`, `pickup.enabled`, `store.whatsapp`, `reservation.minutes = 10`).

### 4.8 Discounts

**discount_codes**: `id, code citext unique, type discount_type, value int (percent ×100 or pesewas), min_order_pesewas, starts_at, ends_at, usage_limit, per_customer_limit, single_use_per_subscriber boolean, applies_to ('all'|'category'|'product'|'look'), applies_to_ids uuid[], active, created_by, created_at`.
**discount_redemptions**: `id, discount_code_id →, order_id → unique, customer_id, phone, amount_pesewas, created_at`.

### 4.9 POS

**pos_devices**: `id, label ('Shop tablet'), last_seen_at, created_at`.
**pos_shifts**: `id, device_id →, opened_by → staff_users, closed_by →, status shift_status, opening_float_pesewas, counted_cash_pesewas, expected_cash_pesewas (computed at close), opened_at, closed_at, note`.
POS sales are rows in `orders` with `channel='pos'`, `delivery_method='in_store'`, `fulfilment_status='collected'`.

### 4.10 Engagement

**wishlist_items**: `(customer_id, product_id) PK, created_at`.
**newsletter_subscribers**: `id, email citext unique null, phone unique null, consent_at !, source, welcome_discount_code_id, unsubscribed_at`.
**reviews** (P2): `id, product_id, order_item_id unique, customer_id, rating 1–5, body, status ('pending'|'approved'|'rejected'), created_at`.

### 4.11 Notifications

**notifications**: `id, channel notification_channel, template text, to_address text (phone/email), order_id → null, payload jsonb, status notification_status, provider_message_id, attempts int, last_error, scheduled_at, sent_at, created_at`.

### 4.12 Audit log

**audit_logs** (append-only)
| Column | Type | Notes |
|---|---|---|
| id | bigint identity PK | ordered for hash chain |
| occurred_at | timestamptz ! default now() | |
| actor_type | actor_type ! | |
| actor_id | uuid | |
| actor_label | text | snapshot "Ama (staff)" |
| action | text ! | `product.update_price`, `inventory.adjust`, `order.refund`, `auth.sign_in`, `auth.sign_in_failed`, `staff.role_change`, `access.denied` … |
| entity_type | text | `product`, `variant`, `order`, `staff_user` … |
| entity_id | text | |
| before | jsonb | changed fields only |
| after | jsonb | |
| reason | text | |
| ip | inet | |
| user_agent | text | |
| device_label | text | |
| request_id | text | |
| prev_hash | bytea ! | |
| hash | bytea ! | sha256(prev_hash ‖ canonical_json(row)) |

Indexes: `(occurred_at desc)`, `(actor_id, occurred_at desc)`, `(entity_type, entity_id, occurred_at desc)`, `(action)`.

Protection:
```sql
REVOKE UPDATE, DELETE, TRUNCATE ON audit_logs FROM app_rw;
CREATE FUNCTION audit_logs_immutable() RETURNS trigger AS $$
BEGIN RAISE EXCEPTION 'audit_logs is append-only'; END; $$ LANGUAGE plpgsql;
CREATE TRIGGER trg_audit_logs_immutable BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION audit_logs_immutable();
```
Hash chain is computed inside the insert function (`packages/core/audit`) under `pg_advisory_xact_lock(<audit_key>)` so concurrent inserts chain correctly.

### 4.13 Services: appointments

**shop_hours**: `weekday int (0–6) PK, opens_at time, closes_at time, closed boolean`.
**shop_closures**: `id, date, reason` (holidays).
**appointment_types**: `id, kind appointment_kind unique, label, duration_min, slot_capacity int (people per slot), bookable_online boolean, lead_time_hours, active`.

**appointments**
| Column | Type | Notes |
|---|---|---|
| id | uuid ! PK | |
| ref | text ! unique | public `SU-A-…`, used in the manage link |
| type_id | → appointment_types ! | |
| starts_at | timestamptz ! | slot start (Africa/Accra = UTC) |
| party_size | int ! default 1 | group fittings use > 1 |
| status | appointment_status ! | |
| customer_id | → customers | |
| contact_name, contact_phone | text ! | snapshot |
| notes | text | |
| details | jsonb | booking answers (garment, work wanted, occasion, date needed by) |
| alteration_job_id / bespoke_job_id / event_id / order_id | → | what it's for |
| rescheduled_from_id | → appointments | |
| source | text ! | 'online' \| 'staff' \| 'walk_in' |
| manage_token_hash | text | signed manage link |
| created_by_staff_id | → staff_users | |
| created_at, updated_at | | |

Index `(starts_at, type_id) where status in ('booked','confirmed','arrived')`.
**appointment_slot_usage**: `(type_id, starts_at) PK, booked int ! default 0, capacity int !` — the guarded counter for concurrency (§ 6.7).

### 4.14 Services: alterations

**alteration_work_items** (price list, owner-managed): `id, label ('Shorten trousers'), garment ('trousers'|'jacket'|'shirt'|'any'), price_pesewas, turnaround_days, publish_from_price boolean, active, sort_order`.

**alteration_jobs**
| Column | Type | Notes |
|---|---|---|
| id | uuid ! PK | |
| job_number | text ! unique | `SU-J-4821` |
| customer_id | → customers ! | |
| contact_phone | text ! | snapshot |
| garment_description | text ! | |
| bought_here_order_id | → orders | for fit-guarantee items |
| tag_number | text | physical tag on the garment |
| status | alteration_status ! | |
| payment_state | job_payment_state ! | |
| subtotal_pesewas, total_pesewas | int ! | server-computed from items |
| due_at | timestamptz ! | |
| notes | text | measurements/instructions |
| received_by, completed_by | → staff_users | |
| received_at, ready_at, collected_at, cancelled_at | timestamptz | |
| created_at, updated_at | | |

**alteration_job_items**: `id, job_id →, work_item_id → null, label (snapshot), price_pesewas (snapshot; 0 when covered by fit guarantee), covered_by_guarantee boolean, custom_price_approved_by → staff_users (owner) null`.

### 4.15 Services: bespoke and measurements

**bespoke_stages** (config): `key text PK ('consultation'…), label, sort_order, requires_deposit boolean, requires_full_payment boolean, notify_customer boolean, active`.
**fabrics** (optional list): `id, name, composition, colour, price_hint_pesewas, active`.

**bespoke_jobs**
| Column | Type | Notes |
|---|---|---|
| id | uuid ! PK | |
| job_number | text ! unique | `SU-B-0213` |
| customer_id | → customers ! | |
| event_id | → events | wedding/group |
| garment_type | text ! | 'two_piece' \| 'three_piece' \| 'tuxedo' \| 'jacket' \| 'trousers' \| 'other' |
| spec | jsonb ! | fabric, lapel, buttons, lining, fit notes |
| measurement_profile_id | → measurement_profiles | the profile used |
| stage | text ! → bespoke_stages.key | |
| quote_pesewas | int | set/approved by owner |
| quote_approved_by | → staff_users | |
| deposit_required_pesewas | int | from quote × setting |
| paid_pesewas | int ! default 0 | sum of verified payments (maintained in the payment transaction) |
| payment_state | job_payment_state ! | |
| needed_by | date | customer's date |
| due_at | timestamptz | promised date |
| collected_at, cancelled_at | timestamptz | |
| created_by | → staff_users | |
| created_at, updated_at | | |

Check: `paid_pesewas >= 0`. Core rules: no `in_production` before `paid_pesewas >= deposit_required_pesewas`; no `collected` while `paid_pesewas < quote_pesewas`.
**bespoke_job_events**: `id, job_id →, from_stage, to_stage, note, visible_to_customer, actor_id, created_at`.

**measurement_profiles**
| Column | Type | Notes |
|---|---|---|
| id | uuid ! PK | |
| customer_id | → customers ! | |
| measurements | jsonb ! | `{chest, waist, seat, shoulder, sleeve, jacket_length, trouser_length, inseam, neck, thigh, …}` in cm, validated by Zod |
| notes | text | posture, preferences |
| measured_by | → staff_users ! | |
| measured_at | timestamptz ! | |
| superseded_at | timestamptz | new profile replaces old; history kept |

**private_files**: `id, owner_type ('bespoke_job'|'appointment'|'measurement_profile'), owner_id, blob_key, mime, size_bytes, uploaded_by_type, uploaded_by_id, created_at`. Served only via signed URL after a permission check.

### 4.16 Events (weddings & groups)

**events**: `id, ref unique ('SU-W-…'), title ('Mensah wedding'), event_date, organiser_customer_id →, status event_status, party_size, style_notes, created_at, updated_at`.
**event_members**: `id, event_id →, customer_id → null, name, phone, role ('groom'|'groomsman'|'other'), look_id → null, size_notes, order_id → null, bespoke_job_id → null`.

## 5. Row counts and growth (year 1 estimate)

| Table | Rows |
|---|---|
| products / variants | ~100 / ~700 |
| orders / order_items | ~8k / ~20k |
| appointments | ~6k |
| alteration_jobs / bespoke_jobs | ~4k / ~500 |
| inventory_movements | ~50k |
| audit_logs | ~200k |
| notifications | ~80k |

Comfortably within a small Neon instance; no partitioning needed in v1.

## 6. Critical queries and transactions

### 6.1 Reserve stock for checkout

```sql
BEGIN;
-- lines sorted by variant_id to avoid deadlocks
UPDATE inventory_levels
   SET reserved = reserved + $qty, updated_at = now()
 WHERE location_id = $loc AND variant_id = $variant
   AND on_hand - reserved >= $qty
RETURNING variant_id;
-- 0 rows → ROLLBACK and report $variant as unavailable
INSERT INTO stock_reservations (id, variant_id, location_id, order_id, qty, status, expires_at)
VALUES ($id, $variant, $loc, $order, $qty, 'active', now() + interval '10 minutes');
COMMIT;
```

### 6.2 Commit on verified payment (idempotent)

```sql
BEGIN;
SELECT payment_status FROM orders WHERE id = $order FOR UPDATE;   -- if already 'paid', COMMIT and exit
-- for each active reservation of the order:
UPDATE inventory_levels
   SET on_hand = on_hand - r.qty, reserved = reserved - r.qty, updated_at = now()
  FROM stock_reservations r
 WHERE r.order_id = $order AND r.status = 'active'
   AND inventory_levels.variant_id = r.variant_id AND inventory_levels.location_id = r.location_id;
INSERT INTO inventory_movements (...) SELECT ... 'sale_online' ...;
UPDATE stock_reservations SET status = 'converted', resolved_at = now() WHERE order_id = $order AND status = 'active';
UPDATE orders SET payment_status = 'paid', paid_at = now() WHERE id = $order;
INSERT INTO order_events (...); -- 'payment.paid'
COMMIT;
```
If the order has **no active reservation** (expired), re-attempt a reservation (6.1 conditions) for each line inside the same transaction; on failure set `flag = 'needs_attention'` and create `oversell_alerts (source='late_payment')`.

### 6.3 Release expired reservations (every minute)

```sql
WITH expired AS (
  UPDATE stock_reservations SET status = 'expired', resolved_at = now()
   WHERE status = 'active' AND expires_at < now()
  RETURNING variant_id, location_id, qty
)
UPDATE inventory_levels il
   SET reserved = il.reserved - e.total, updated_at = now()
  FROM (SELECT variant_id, location_id, sum(qty) total FROM expired GROUP BY 1,2) e
 WHERE il.variant_id = e.variant_id AND il.location_id = e.location_id;
```

### 6.4 POS sale (online)
Single transaction: guard `on_hand - reserved >= qty` per line (as 6.1 but decrementing `on_hand` directly), insert order (`channel='pos'`, `payment_status='paid'`, `fulfilment_status='collected'`), items, payment, movements (`sale_pos`), audit entry. `pos_client_sale_id` unique makes retries safe.

### 6.5 POS offline sync
Same as 6.4 **without** the availability guard; after applying, `SELECT on_hand, reserved` — if `on_hand < 0` or `on_hand < reserved` → insert `oversell_alerts (source='pos_offline_sync', shortfall = …)` and notify owner.

### 6.6 Size exchange (one transaction)
Lock both `inventory_levels` rows in variant-id order; guard the new size `on_hand - reserved >= qty`; `on_hand + qty` for the returned size (`exchange_in`), `on_hand - qty` for the new size (`exchange_out`); update `order_items.returned_qty` and add the new line; price difference (server-computed) becomes a payment or refund; audit entry.

### 6.7 Book an appointment slot (no overbooking)

```sql
BEGIN;
INSERT INTO appointment_slot_usage (type_id, starts_at, booked, capacity)
VALUES ($type, $start, 0, $capacity) ON CONFLICT DO NOTHING;
UPDATE appointment_slot_usage
   SET booked = booked + $party
 WHERE type_id = $type AND starts_at = $start AND booked + $party <= capacity
RETURNING booked;          -- 0 rows → slot full, ROLLBACK, offer next free slots
INSERT INTO appointments (...);
COMMIT;
```
Cancel/reschedule decrements `booked` in the same transaction. Slot validity (inside shop hours, not a closure, lead time, horizon) is checked in core before the transaction.

### 6.8 Job payments
Recording a verified job payment (POS or webhook) runs in one transaction: insert/confirm `payments` row → recompute `paid_pesewas` from verified payments → update `payment_state` → write timeline + audit. Idempotent on payment reference.

### 6.9 Staff-safe reads
Staff queries go through `packages/core` selectors that **omit** `cost_pesewas`, `total` aggregates, services income and customer lifetime spend columns from the SELECT list, e.g. `selectOrderForActor(actor)` builds the column list from the actor's permissions.

## 7. Database roles and access

| Role | Grants |
|---|---|
| `migrator` | Owner of schema; DDL; used only by CI migration step |
| `app_rw` | SELECT/INSERT/UPDATE/DELETE on app tables; **SELECT, INSERT only** on `audit_logs`, `inventory_movements`, `webhook_events`; no DDL |
| `readonly` | SELECT on all except auth secrets tables (`staff_accounts`, `staff_two_factors`, `customer_verifications`) and `measurement_profiles`, `private_files` |

Connection: pooled (Neon pooler) for app traffic; direct connection for migrations.

## 8. Migrations and seed

- `packages/db/schema/*.ts` (Drizzle) is the source of truth; `drizzle-kit generate` → review SQL → commit to `packages/db/migrations`.
- Hand-written SQL migrations for: triggers (audit immutability, `updated_at`), generated `search_vector`, `pg_trgm`/`citext` extensions, role grants.
- Seed (`pnpm db:seed`): location `shop-main`, categories, size charts (EU jacket 44–58 with standard chest measurements, marked as placeholders until the owner confirms), appointment types, shop hours (placeholder until PRD Q8), default bespoke stages, alteration price list (placeholder items with **no** published prices until PRD Q4), Accra zones + regions (placeholder fees until PRD Q9), settings defaults, demo products (dev only, clearly fake names, never real customer data).
- Catalogue import: `pnpm --filter admin import-products file.csv` for the first load from the owner's captions (title, category, colour, sizes, price).
- Owner bootstrap (prod): `pnpm --filter admin bootstrap-owner --email …` creates the owner and prints a one-time invite link; refuses to run if an owner exists.

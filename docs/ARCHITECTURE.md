# Architecture

A multi-vendor reptile marketplace for Thailand. It launches with one breeder,
but every table, permission and screen is built for any number of breeders.

## Stack

| Layer | Choice | Why |
|---|---|---|
| Frontend | Next.js 15 (App Router), TypeScript, Tailwind CSS v4 | Server components keep secrets and queries on the server; fast on mobile |
| Backend | Supabase (PostgreSQL, Auth, Storage) | Row Level Security enforces permissions in the database itself |
| Hosting | Vercel | Zero-config Next.js hosting |
| Extra deps | `@supabase/ssr`, `zod`, `qrcode`, `server-only` | Nothing else. No UI kit, no icon library, no ORM |

## Folder structure

```
supabase/
  migrations/            schema, business logic, RLS, storage, reference catalogue
  seed.sql               DEV ONLY demo data (all flagged is_demo, labelled "DEMO")
  tests/                 SQL end-to-end test of the order/payment/commission rules
src/
  app/
    (site)/              public storefront (home, marketplace, animals, breeders, orders, legal)
    admin/               administrator dashboard (role-checked in layout + every action + RLS)
    breeder/             simple breeder area (read-only + "I've received payment")
    actions/             server actions: public.ts, admin.ts, breeder.ts, auth.ts
    login/, auth/        sign-in, invite/password links, sign-out
  components/            site/, admin/, ui/
  lib/
    supabase/            server, browser, service-role and middleware clients
    promptpay.ts         PromptPay QR payload (EMVCo + CRC16), no dependency
    queries.ts           storefront data access
    validation.ts        zod schemas for every form
  config/site.ts         temporary brand name, WhatsApp, contact settings
  content/legal.tsx      policy templates
```

## Security model

Permissions are enforced in three layers, so a mistake in one doesn't open the data:

1. **Middleware** redirects signed-out users away from `/admin` and `/breeder`.
2. **Server code** checks the role in layouts and again in every server action.
3. **PostgreSQL** (the layer that actually matters):
   - RLS on every table. Anonymous visitors can only read approved listings, active breeders and active catalogue items.
   - `breeder_private` (commission %, PromptPay details) has no public policy at all.
   - Orders, payments and commissions have **no insert/update policies**. They change only through
     `SECURITY DEFINER` functions (`create_order`, `report_payment`, `confirm_payment`,
     `set_order_status`, `record_commission_payment`) that validate every step.
   - Guard triggers stop breeders changing their own commission, status or verification, moving listings to
     another breeder, or marking animals sold. They also stop anyone, admins included, editing an
     order's status or amount directly.

The service-role key is only used server-side, for two narrow jobs: storing a customer's payment slip
in a private bucket, and inviting a breeder login.

Customers don't need accounts. When an order is created they get a random 192-bit token in their
private order link, and only its SHA-256 hash is stored.

## Order → payment → commission flow

```
Customer: "Buy / reserve"            create_order()
  └─ order created, animal RESERVED for 24h, reference ORD-XXXXXXXX
Customer sees breeder's PromptPay QR (amount embedded) on /orders/REF?t=token
Customer: "I have paid" (+ optional slip)      report_payment()
  └─ status: payment_reported   (slip = supporting evidence only)
Breeder (optional): "I've received payment"    breeder_acknowledge_payment()
Admin verifies receipt → "Confirm payment"     confirm_payment()
  └─ requires received amount ≥ amount due + explicit "verified" tick
  └─ order payment_confirmed, animal SOLD, commission row created:
       commission = round(total × order.commission_rate / 100, 2)
Admin → completed / refunded / cancelled        set_order_status()
Admin records breeder's commission payment      record_commission_payment()
```

- The commission rate is **per breeder** (`breeder_private.commission_rate`, default 10%), and is
  **copied onto each order when it's placed**, so changing a rate never rewrites past sales.
- Unpaid holds expire after 24 hours. Expired orders are cancelled and the animal is released
  when the next order is placed or an admin opens the dashboard. No cron job is needed. A `pg_cron`
  job calling `release_expired_holds()` can be added later.
- Reporting distinguishes **total sales**, **commission earned**, **commission collected** and
  **outstanding commission** (`admin_dashboard_stats()`, `breeder_sales_summary()`).

## Legal / eligibility gate

A listing can only become **Available** when **all** of these are true (enforced by a database trigger):

- its species is active and marked **eligible** by an admin (species start as *under review*);
- its documentation status is **verified**;
- it is captive bred;
- its breeder is **active**.

If a species is later set to restricted or prohibited (or deactivated), all its live listings are
taken down automatically.

## Extending later (no rebuild needed)

| Feature | Where it plugs in |
|---|---|
| More breeders | Admin → Breeders → Register. Everything is already scoped by `breeder_id` |
| Breeder self-service listings | RLS + guard trigger already allow breeders to insert/edit their own animals (forced to *pending approval*). Only UI is needed |
| New categories/species | Admin → Catalogue. Storefront filters only show categories that have stock |
| Payment gateway (Omise, 2C2P, Stripe…) | `payments.provider` + `payments.external_id`. Add a webhook route that calls `confirm_payment` logic |
| Customer accounts | `profiles.role = 'customer'` exists. Add `orders.customer_user_id` |
| Reviews, featured/promoted listings, subscriptions | New tables keyed to `breeders`/`animals`, plus `is_featured` already exists |
| Thai language | Strings are centralised in pages/`content/`. Add `next-intl` and a `[locale]` segment |
| Analytics | `order_status_history` is a full audit trail; add Vercel Analytics for traffic |

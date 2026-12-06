# BeyondStride Booking

Online booking and payment pages for tour operators in Thailand. One app serves many operators. Each operator gets
their **own branded booking page** (`/{operator}`) with a live calendar, and customers pay the operator **directly**:

- **Card / Apple Pay / Google Pay / Alipay / WeChat Pay**, in the tourist's own currency, through the operator's own **Stripe** account
- **PromptPay QR** for Thai customers, confirmed by the operator

The platform never holds customer money. It records its commission (default 15%, set per operator) on every paid
booking and produces **monthly commission statements** to invoice each operator.

> The previous Reptara reptile-marketplace version is kept on the `reptara-v1` branch.

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for how it works.

## What's in it
- **Customer side:** operator page, tour pages with a live availability calendar (capacity, closed days, notice period, seasons), checkout, Stripe payment, booking page with PromptPay QR, and confirmation emails
- **Operator dashboard** (`/manage`): bookings, calendar with closed days, tours and photos, Stripe and PromptPay settings, profile and branding, licence and insurance uploads, commission statements
- **Admin** (same dashboard, more rights): all operators, activation and verification, commission rate, inviting operator logins, recording commission payments, CSV exports

## Environment variables
See `.env.example`. New compared with Reptara: **`APP_ENCRYPTION_KEY`**, which encrypts operators' Stripe keys.

## Database
- Fresh project: run `supabase/migrations/*` in order (or `supabase db push`).
- Converting the existing Reptara database: run `supabase/manual/reset-live-database.sql` once in the SQL Editor.
- Tests: `PSQL="psql …" ./supabase/tests/run.sh` (creates a throwaway database and runs `supabase/tests/flow_test.sql`).

## Onboarding an operator
1. **Admin → Operators → Add operator.** Set the page address, name, colours and cancellation policy.
2. Upload their **TAT licence and insurance**, verify them, and set the status to **Active**.
3. **Invite their login.** They then connect Stripe themselves (Settings & payments → step-by-step guide) and add PromptPay.
4. Add tours with photos, prices, spots per day and operating days, then set each one to **Live**.
5. Share `https://YOUR-SITE/{operator}`.

## Card payments: how they work
- The operator creates a **Stripe restricted key** with only *Checkout Sessions: Write* permission and pastes it in.
  It is encrypted (AES-256-GCM) before being stored and can only create payment pages.
- Checkout uses Stripe's hosted page (`locale=auto`). With **Adaptive Pricing** on in the operator's Stripe settings,
  tourists see and pay in their own currency while the operator receives THB.
- Payment is verified **server-side with Stripe** when the customer returns, when the booking page is opened, when the
  dashboards load, and through an optional per-operator webhook (`/api/stripe/webhook/{operatorId}`).
- Refunds are made by the operator in Stripe; they then mark the booking refunded, which cancels the commission on it.

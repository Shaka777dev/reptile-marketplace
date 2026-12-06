# Architecture

**Stack:** Next.js 15 (App Router) + TypeScript + Tailwind v4 on Vercel (Singapore region); Supabase (Postgres, Auth, Storage, RLS).
**Extra dependencies:** `@supabase/ssr`, `zod`, `qrcode`, `server-only`. Stripe is called over REST with `fetch`, so there is no SDK.

## Routes
| Path | Who | What |
|---|---|---|
| `/` | public | Platform landing page for operators + sign-up enquiry |
| `/{operator}` | public | Operator booking page (their brand colour, logo, cover, tours) |
| `/{operator}/{tour}` | public | Tour details + availability calendar |
| `/{operator}/{tour}/book` | public | Customer details + payment choice |
| `/b/{reference}?t=token` | customer | Private booking page / receipt / PromptPay QR |
| `/manage/*` | admin + operators | One dashboard; RLS scopes operators to their own data |
| `/api/availability` | public | Calendar month data |
| `/api/stripe/webhook/{operatorId}` | Stripe | Optional instant confirmation |

## Data model
`operators` (public profile) · `operator_private` (commission %, encrypted Stripe key, PromptPay) · `tours` · `tour_images` ·
`blocked_dates` · `bookings` · `booking_status_history` · `payments` · `commissions` · `commission_payments` · `documents` ·
`enquiries` · `profiles` (role: admin / operator / customer).

## Booking lifecycle
```
create_booking()  -> pending_payment (holds spots: card 35 min, PromptPay 24 h)
  card:      Stripe Checkout -> verified with Stripe -> mark_stripe_paid() -> confirmed (+ commission)
  promptpay: customer reports -> payment_reported -> operator confirm_manual_payment() -> confirmed (+ commission)
unpaid hold passes            -> expired (spots released; checked lazily, no cron)
operator/admin: cancel (unpaid) · completed · refunded (voids outstanding commission)
```
- `create_booking` locks the tour row, so two customers can't take the last spots at the same time.
- Availability (`tour_availability`) = active tour and operator + operating weekday + notice/advance window + season
  + not a closed day + capacity minus held/paid guests.
- Status, amounts, date and guests change **only** through database functions (guard trigger), each one logged in
  `booking_status_history`.

## Security
- Middleware → server role checks in every action → **RLS** on every table.
- Operators can't change their own commission, status, verification or page address (guard triggers).
- Stripe keys are AES-256-GCM encrypted with `APP_ENCRYPTION_KEY`; only the server decrypts them.
- `mark_stripe_paid` / `attach_checkout_session` are callable only by the service role, after the server has checked the payment with Stripe.
- Customer booking access uses a random 192-bit token in the link (only its SHA-256 is stored).

## Later
- **Stripe Connect** once a company exists: operators onboard with a button instead of a key. Only `lib/payments.ts` and the settings screen change.
- Time slots (per-slot capacity), Thai/Chinese translations (`next-intl`), custom domains per operator (Vercel domains + host → operator lookup), reviews, LINE notifications, an AI support bot.

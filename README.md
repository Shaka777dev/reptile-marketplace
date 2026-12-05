# Reptile Marketplace (working name: "Siam Scales")

A multi-vendor marketplace for captive-bred reptiles in Thailand. It's built with Next.js, Supabase
and Vercel, and launches with one breeder (Australian pythons), with room for many more.

- **Public site:** homepage, marketplace with search/filters, animal pages, breeder profiles, contact, policies
- **Ordering:** no customer account needed, order reference, 24h hold, PromptPay QR with the amount embedded, "I have paid" with optional slip
- **Admin:** dashboard, animals (photos, documents, approval), breeders (payment details, commission %), orders (manual payment verification), commissions (record payments, CSV export), catalogue (species legal eligibility), enquiries
- **Breeder area:** sees their own orders/listings/commission and can report "payment received"

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for how it fits together and why.

---

## Setup (about 30 minutes)

### 1. Create the Supabase project
1. Go to [supabase.com](https://supabase.com) → **New project**. Region: **Southeast Asia (Singapore)**.
2. Save the database password somewhere safe.
3. In **Project Settings → API**, copy the **Project URL**, the **anon public** key and the **service_role** key.

### 2. Create the database
Install the Supabase CLI (`npm i -g supabase`, or see the Supabase docs), then from this folder:

```bash
supabase login
supabase link --project-ref YOUR-PROJECT-REF
supabase db push          # runs everything in supabase/migrations
```

> Do **not** run `supabase/seed.sql` on the live project. It contains demo animals for local testing only.
> No CLI? Paste each file in `supabase/migrations/` (in order) into **SQL Editor** and run it instead.

### 3. Create your admin login
1. Supabase → **Authentication → Users → Add user** → your email + a strong password (tick *Auto confirm*).
2. Supabase → **SQL Editor**, run:
   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = 'you@example.com');
   ```
3. Supabase → **Authentication → URL Configuration**: set **Site URL** to your live domain and add
   `https://YOUR-DOMAIN/auth/callback` to the redirect URLs (used for breeder invitations).

### 4. Run locally
```bash
cp .env.example .env.local   # fill in the values
npm install
npm run dev                  # http://localhost:3000, admin at /admin
```

### 5. Deploy to Vercel
1. [vercel.com](https://vercel.com) → **Add New → Project** → import this GitHub repo.
2. Add the same environment variables as `.env.local`, with `NEXT_PUBLIC_SITE_URL` set to the live URL.
3. Deploy.

### 6. Launch checklist (first breeder)
1. **Admin → Catalogue:** review each species' legal status in Thailand (Wildlife Preservation and Protection Act B.E. 2562 / DNP, CITES), write what you checked in the notes, and set it to *Eligible*. Every species starts as *Under review*, so nothing can be sold until you do this.
2. **Admin → Breeders → Register breeder:** add Dave's profile, then on the next screen enter his **PromptPay** details and confirm the **10%** commission. Upload his documents, and set status **Active** / verification **Verified**.
3. **Admin → Animals → Add animal:** fill in the details, add photos (auto-resized), upload the breeding record/permits, mark the documents **Verified**, then **Approve & publish**.
4. Add a hero photo at `public/images/hero.jpg` (landscape, around 2400px wide). Until then the homepage shows a dark green gradient.
5. Set `NEXT_PUBLIC_WHATSAPP_NUMBER`, and optionally `RESEND_API_KEY` + `ADMIN_NOTIFY_EMAIL` for new-order emails.
6. Have a Thai lawyer review `src/content/legal.tsx`.
7. Place a test order with a ฿1 animal, scan the QR in your banking app to check the name and amount, then cancel it.

---

## Local development with demo data
```bash
supabase start            # local Postgres + Auth + Storage in Docker
supabase db reset         # migrations + seed.sql (demo breeder & animals, all labelled DEMO)
npm run db:test           # end-to-end SQL test of orders, payments, commission and permissions
```

## Changing the name
Set `NEXT_PUBLIC_SITE_NAME`. The name appears everywhere from `src/config/site.ts`.

## Notifications
New orders, payment reports and enquiries always appear in the admin dashboard, with badges in the
sidebar. Email alerts are optional: set `RESEND_API_KEY`, `NOTIFY_FROM_EMAIL` and `ADMIN_NOTIFY_EMAIL`.

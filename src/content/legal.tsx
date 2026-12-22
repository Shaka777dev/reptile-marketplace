import { AD_WINDOW_DAYS, GROWTH_RATE, INVOICE_DUE_DAYS, PAUSE_AFTER_DAYS, PLANS } from "@/config/pricing";
import { CookieSettingsButton } from "@/components/site/analytics";
import { siteConfig } from "@/config/site";

// TEMPLATE POLICIES — have a Thai lawyer review these before launch.
const name = siteConfig.name;
const email = siteConfig.contactEmail || "beyondstride.ai@gmail.com";

export const legalPages: Record<string, { title: string; updated: string; body: React.ReactNode }> = {
  "booking-terms": {
    title: "Booking terms",
    updated: "December 2026",
    body: (
      <>
        <p>These terms apply when you book a tour through a booking page powered by {name}.</p>
        <h2>1. Who you are booking with</h2>
        <p>Your contract is with the <strong>tour operator</strong> named on the booking page. The operator provides the tour and is responsible for it. {name} provides the booking software only and is not a tour operator, travel agent or party to your contract.</p>
        <h2>2. Payment</h2>
        <ul>
          <li>Card, Apple Pay and Google Pay payments are processed by Stripe and paid directly to the operator. Your card may be charged in Thai baht or in your own currency where offered.</li>
          <li>PromptPay payments go directly to the operator&apos;s account. Your booking is confirmed once the operator has received the payment.</li>
          <li>Your spots are held for a limited time while you pay (35 minutes for card, 24 hours for PromptPay).</li>
        </ul>
        <h2>3. Cancellations, changes and refunds</h2>
        <p>The operator&apos;s cancellation policy, shown on their page and at checkout, applies. Refunds are issued by the operator. If the operator cancels (for example for weather or safety), you are entitled to a full refund or a new date.</p>
        <h2>4. Safety and conduct</h2>
        <p>Follow the operator&apos;s safety instructions. Some activities have health, age or experience requirements — tell the operator about anything relevant when booking.</p>
        <h2>5. Liability</h2>
        <p>The operator is responsible for the tour. To the extent permitted by Thai law, {name} is not liable for the tour itself, but we will help you contact the operator if there is a problem with a booking.</p>
      </>
    ),
  },
  privacy: {
    title: "Privacy policy",
    updated: "December 2026",
    body: (
      <>
        <p>This policy explains how booking data is handled in line with Thailand&apos;s Personal Data Protection Act B.E. 2562 (PDPA).</p>
        <h2>What we collect</h2>
        <ul>
          <li>Your name, email, optional phone number, country, pickup location and notes.</li>
          <li>Booking details (tour, date, guests, amount). Card details are entered on Stripe&apos;s page — we never see or store them.</li>
          <li>For PromptPay, any payment slip you choose to upload.</li>
        </ul>
        <h2>Why</h2>
        <p>To make and manage your booking with the operator (contract), to prevent fraud (legitimate interest) and to keep records required by law.</p>
        <h2>Who sees it</h2>
        <p>The tour operator you book with, our administrators, and service providers that host the system or process payments (Stripe, Supabase, Vercel). We do not sell personal data.</p>
        <h2>Cookies and advertising</h2>
        <p>We use a few necessary cookies: to keep operators signed in, to recognise a device that has signed in before, and to open your booking page. Booking works without any optional cookies. If you click &ldquo;Accept&rdquo; on the cookie notice, we use the Meta Pixel and Google tag to measure which ads bring visitors and bookings (for example, that a booking was made and its value). We never share your name, email or payment details through them. You can change your mind at any time in <CookieSettingsButton className="font-semibold underline">Cookie settings</CookieSettingsButton>, here or at the bottom of our pages.</p>
        <h2>Your rights</h2>
        <p>You can ask to access, correct or delete your data, or object to its use, by contacting the operator or us. Email us at <a href={`mailto:${email}`} className="font-semibold underline">{email}</a>.</p>
      </>
    ),
  },
  "operator-terms": {
    title: "Operator terms",
    updated: "December 2026",
    body: (
      <>
        <p>These terms apply to tour operators using {name}.</p>
        <ul>
          <li><strong>Eligibility:</strong> you must hold the licences and insurance required for your activities in Thailand and keep them valid. We may ask for copies at any time.</li>
          <li><strong>Payments:</strong> customer payments go directly to your Stripe or bank account. We never hold customer money.</li>
          <li><strong>Plans and fees:</strong> you are on the plan shown in your dashboard (Starter: {PLANS.starter.rate}% of each paid booking, no monthly fee; Pro: {PLANS.pro.rate}% of each paid booking plus ฿{PLANS.pro.monthlyFee.toLocaleString()} a month; or rates agreed with you in writing). Payment-provider fees (card, PromptPay) are charged to you separately by the provider.</li>
          <li><strong>Bookings from our advertising:</strong> if a customer books within {AD_WINDOW_DAYS} days of clicking an ad that {name} paid for and ran for you, the fee on that booking is {GROWTH_RATE}% (or the rate agreed with you) instead of your plan rate. These bookings are clearly marked in your dashboard and on your invoice. Bookings from your own marketing, other websites and repeat customers are always charged at your plan rate.</li>
          <li><strong>Invoices:</strong> you receive one invoice per month for the previous month&apos;s fees, payable within {INVOICE_DUE_DAYS} days by PromptPay or bank transfer.</li>
          <li><strong>Late payment:</strong> if an invoice is still unpaid {PAUSE_AFTER_DAYS} days after its due date, online booking on your page is paused until it is paid. Existing bookings are not affected, and your page reopens as soon as payment is confirmed.</li>
          <li><strong>Refunds:</strong> you are responsible for refunds under your cancellation policy. Commission is not charged on bookings you refund in full: mark the booking refunded, with the refund reference, and we take the fee off once we have checked it.</li>
          <li><strong>Your responsibility:</strong> you are solely responsible for running your tours safely and as described. {name} provides software only.</li>
          <li><strong>Keys and access:</strong> keep your Stripe restricted key private. You can replace or remove it from your dashboard at any time.</li>
        </ul>
      </>
    ),
  },
};

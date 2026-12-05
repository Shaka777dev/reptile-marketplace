import { siteConfig } from "@/config/site";

// TEMPLATE POLICIES — have these reviewed by a Thai lawyer before launch.
// Written in plain English; Thai translations can be added alongside later.

const name = siteConfig.name;

export const legalPages: Record<string, { title: string; updated: string; body: React.ReactNode }> = {
  terms: {
    title: "Terms & conditions",
    updated: "December 2026",
    body: (
      <>
        <p>These terms apply when you use {name} (&quot;the marketplace&quot;, &quot;we&quot;) to browse or buy animals from independent breeders (&quot;breeders&quot;).</p>
        <h2>1. Our role</h2>
        <p>{name} is a marketplace. Animals are sold by independent breeders, not by us. The contract of sale is between you and the breeder. We review breeders and listings, but we do not take ownership of animals.</p>
        <h2>2. Orders and reservations</h2>
        <ul>
          <li>When you place an order you receive an order reference and a private order link. Keep the link private.</li>
          <li>An animal is held for you for 24 hours while payment is outstanding. Unpaid orders are cancelled automatically after that.</li>
          <li>Prices are in Thai baht (THB). The breeder may decline an order, for example if they believe the buyer cannot care for the animal.</li>
        </ul>
        <h2>3. Payment</h2>
        <ul>
          <li>You pay the breeder directly, currently by PromptPay QR. {name} does not hold your money.</li>
          <li>An order is only treated as paid once the breeder or our team has verified receipt. A payment screenshot alone does not confirm payment.</li>
          <li>Never pay anyone other than the account shown on your order page. We will never ask you to pay to a different account by message.</li>
        </ul>
        <h2>4. Collection and delivery</h2>
        <p>Collection or delivery is arranged between you and the breeder. Live animals must be transported legally and humanely.</p>
        <h2>5. Cancellations and refunds</h2>
        <p>Because animals are live and held off the market for you, cancellations after payment are at the breeder&apos;s discretion. If a breeder cannot supply a paid-for animal, they must refund you in full. Contact us if a problem cannot be resolved with the breeder.</p>
        <h2>6. Health and suitability</h2>
        <p>Breeders must describe animals honestly. You are responsible for preparing suitable housing and for complying with any laws that apply to keeping the species.</p>
        <h2>7. Liability</h2>
        <p>To the extent permitted by Thai law, {name} is not liable for the condition of animals or the actions of breeders, but we will remove breeders who break our rules.</p>
        <h2>8. Changes</h2>
        <p>We may update these terms. The version shown here applies to orders placed after the date above.</p>
      </>
    ),
  },
  privacy: {
    title: "Privacy policy",
    updated: "December 2026",
    body: (
      <>
        <p>This policy explains how {name} handles personal data in line with Thailand&apos;s Personal Data Protection Act B.E. 2562 (PDPA).</p>
        <h2>What we collect</h2>
        <ul>
          <li><strong>Buyers:</strong> name, phone number, optional email, order notes, and any payment slip you choose to upload.</li>
          <li><strong>Enquiries:</strong> the details you include in your message.</li>
          <li><strong>Breeders:</strong> profile information, contact details, payment details and supporting documents.</li>
        </ul>
        <h2>Why we use it</h2>
        <ul>
          <li>To process your order and let the breeder contact you (contract).</li>
          <li>To verify payments and prevent fraud (legitimate interest).</li>
          <li>To keep records required for legal compliance in the wildlife trade (legal obligation).</li>
        </ul>
        <h2>Who sees it</h2>
        <p>Your order details are shared with the breeder you are buying from and with our administrators. We use trusted service providers to host the site and database. We do not sell personal data.</p>
        <h2>How long we keep it</h2>
        <p>Order records are kept for as long as needed for accounting and legal purposes. You can ask us to delete data we are not required to keep.</p>
        <h2>Your rights</h2>
        <p>You may ask to access, correct, delete or receive a copy of your data, or object to its use. Contact us using the details on our contact page.</p>
      </>
    ),
  },
  "animal-welfare": {
    title: "Animal welfare",
    updated: "December 2026",
    body: (
      <>
        <p>Every animal sold through {name} is a living creature that may live for 20 years or more. We expect breeders and buyers to put its welfare first.</p>
        <h2>Our expectations of breeders</h2>
        <ul>
          <li>Animals must be captive bred, healthy, feeding reliably and accurately described.</li>
          <li>Hatchlings must not be sold before they are established on food.</li>
          <li>Animals must be packed and transported safely, with appropriate temperature control.</li>
        </ul>
        <h2>Our expectations of buyers</h2>
        <ul>
          <li>Research the species&apos; adult size, lifespan, temperature and humidity needs before buying.</li>
          <li>Have a secure, correctly heated enclosure set up before the animal arrives.</li>
          <li>Never release a captive reptile into the wild — it is harmful to wildlife and may be illegal.</li>
        </ul>
        <h2>Disclaimer</h2>
        <p>Care information on this site is general guidance, not veterinary advice. Consult a reptile-experienced veterinarian for health concerns. {name} is not responsible for an animal&apos;s health after handover, although breeders are expected to resolve genuine problems fairly.</p>
      </>
    ),
  },
  "seller-requirements": {
    title: "Marketplace seller requirements",
    updated: "December 2026",
    body: (
      <>
        <p>Breeders selling on {name} must meet these requirements. We may suspend breeders who do not.</p>
        <ul>
          <li>Be a genuine breeder based in Thailand, identifiable to our team.</li>
          <li>Only list animals they have bred themselves, or legally acquired breeding stock&apos;s offspring.</li>
          <li>Provide breeding records and any permits or certificates required for the species, and keep them for inspection.</li>
          <li>Only list species that our administrators have approved as eligible for sale.</li>
          <li>Describe animals accurately, with real photographs of the animal being sold.</li>
          <li>Accept payment only through the payment details held on their marketplace profile.</li>
          <li>Pay the marketplace commission on completed sales (currently 10% unless otherwise agreed in writing).</li>
          <li>Comply with Thai law, including the Wildlife Preservation and Protection Act B.E. 2562 and CITES requirements.</li>
        </ul>
      </>
    ),
  },
  "prohibited-species": {
    title: "Prohibited species & listings policy",
    updated: "December 2026",
    body: (
      <>
        <p>{name} does not facilitate wildlife trafficking. Our species eligibility system means a species cannot be listed at all until an administrator has reviewed its legal status in Thailand.</p>
        <h2>Not allowed</h2>
        <ul>
          <li>Wild-caught animals.</li>
          <li>Protected or reserved species under Thai law, unless every required authorisation is in place and verified by us.</li>
          <li>CITES-listed species without the required permits or proof of legal origin.</li>
          <li>Venomous species.</li>
          <li>Animals that are sick, injured, or not yet feeding independently.</li>
          <li>Hybrids or animals misrepresented as another species or morph.</li>
        </ul>
        <h2>How we enforce this</h2>
        <ul>
          <li>Every species starts as &quot;under review&quot; and cannot be sold until approved.</li>
          <li>Every listing is checked, and its documentation verified, before it goes live.</li>
          <li>If a species&apos; status changes, its listings are taken down automatically.</li>
        </ul>
        <p>To report a listing you believe breaks these rules, please contact us.</p>
      </>
    ),
  },
};

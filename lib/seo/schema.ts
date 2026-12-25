// lib/seo/schema.ts
// ============================================================================
// Shared structured-data (schema.org JSON-LD) helpers and the business facts the
// markup uses. Everything here is public information that is already on the site
// (footer, Contact page, Wangaratta page, checkout). Nothing private belongs in
// this file: it is built into the browser code of every page.
// ============================================================================

export const SITE_URL = 'https://www.fluidpowergroup.com.au';
export const ORG_ID = `${SITE_URL}/#organization`;

/** JSON for a <script type="application/ld+json">. "<" is escaped so text can never close the tag. */
export const jsonLdString = (data: unknown): string => JSON.stringify(data).replace(/</g, '\\u003c');

export const abs = (path: string): string => (/^https?:\/\//.test(path) ? path : `${SITE_URL}${path}`);

export interface Crumb {
  name: string;
  /** Path ("/services") or full URL. */
  path: string;
}

export const breadcrumbList = (trail: Crumb[]) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: trail.map((c, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: c.name,
    item: abs(c.path),
  })),
});

export interface FaqItem {
  q: string;
  a: string;
}

export const faqPage = (faqs: FaqItem[]) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map(({ q, a }) => ({
    '@type': 'Question',
    name: q,
    acceptedAnswer: { '@type': 'Answer', text: a },
  })),
});

// ---- Business ---------------------------------------------------------------

export const PICKUP_NOTE =
  'Free store pickup at 44a Murrell Street, Wangaratta. Pay online, then wait for our order-ready email before you come in. Bring your order number or confirmation email.';

/** The business, shown on every page (LocalBusiness + Store, with an @id other markup can point at). */
export const businessSchema = {
  '@context': 'https://schema.org',
  '@type': ['LocalBusiness', 'Store'],
  '@id': ORG_ID,
  name: 'FluidPower Group',
  legalName: 'FluidPower Group Pty Ltd',
  alternateName: ['Fluid Power Group', 'FluidPower', 'Fluid Power', 'FPG', 'FluidPower Group Wangaratta'],
  description:
    "Australia's hydraulics company providing competitive prices using new technology and cutting edge services to deliver products & custom hydraulic solutions.",
  url: SITE_URL,
  telephone: '+61347203323',
  email: 'info@fluidpowergroup.com.au',
  image: `${SITE_URL}/logo-schema.png`,
  // Same clean logo (no yellow glow): the registered version also used on invoices.
  logo: `${SITE_URL}/logo-schema.png`,
  hasMap: 'https://maps.app.goo.gl/GDwwS9JjkjVnNK1BA',
  address: {
    '@type': 'PostalAddress',
    streetAddress: '44a Murrell St',
    addressLocality: 'Wangaratta',
    addressRegion: 'VIC',
    postalCode: '3677',
    addressCountry: 'AU',
  },
  geo: { '@type': 'GeoCoordinates', latitude: -36.3582, longitude: 146.3132 },
  openingHoursSpecification: [
    {
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      opens: '08:00',
      closes: '17:00',
    },
    {
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['Saturday', 'Sunday'],
      opens: '09:00',
      closes: '17:00',
    },
  ],
  contactPoint: [
    {
      '@type': 'ContactPoint',
      contactType: 'customer service',
      telephone: '+61347203323',
      email: 'info@fluidpowergroup.com.au',
      areaServed: 'AU',
      availableLanguage: 'English',
    },
    {
      '@type': 'ContactPoint',
      contactType: 'order enquiries',
      email: 'orders@fluidpowergroup.com.au',
      areaServed: 'AU',
      availableLanguage: 'English',
    },
  ],
  sameAs: [
    'https://www.instagram.com/fluidpowergroup/',
    'https://www.facebook.com/p/FluidPower-Group-100067417586106/',
  ],
  priceRange: '$$',
  currenciesAccepted: 'AUD',
  paymentAccepted: 'PayPal',
  areaServed: { '@type': 'Country', name: 'Australia' },
  knowsAbout: [
    'Hydraulic hoses',
    'Hydraulic hose assemblies',
    'Hydraulic fittings and adapters',
    'Steel tubes',
    'Tube bending, flaring and cutting ring assembly',
    'Hydraulic pressure testing',
    'Hydraulic system design',
  ],
  additionalProperty: [
    { '@type': 'PropertyValue', name: 'In-store pickup', value: PICKUP_NOTE },
    { '@type': 'PropertyValue', name: 'Walk-ins', value: 'Walk-ins are welcome during opening hours.' },
  ],
};

export const websiteSchema = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${SITE_URL}/#website`,
  name: 'FluidPower Group',
  url: SITE_URL,
  inLanguage: 'en-AU',
  publisher: { '@id': ORG_ID },
  potentialAction: {
    '@type': 'SearchAction',
    target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}/catalogue?search={search_term_string}` },
    'query-input': 'required name=search_term_string',
  },
};

// ---- Shipping (for Product offers) ------------------------------------------
// Flat A$12.85 per order, Australia-wide (Wangaratta page FAQ, hose category
// notes, backend lib/pricing/index.js). Steel tubes over 1 metre are a flat A$80
// instead, so tube categories get no shipping block (see products/[id].tsx).
export const flatShippingDetails = {
  '@type': 'OfferShippingDetails',
  shippingRate: { '@type': 'MonetaryAmount', value: 12.85, currency: 'AUD' },
  shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'AU' },
};

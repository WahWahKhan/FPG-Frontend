// lib/seo/faqs.ts
// ============================================================================
// Short FAQ answers for FAQPage markup + the visible FAQ sections.
// RULE: every answer repeats a fact that is already on the site. Source noted per
// block. Do not add new claims here (no warranty, returns, delivery times, towns
// served, 24/7, mobile service, or anything not already published).
// ============================================================================

import type { FaqItem } from './schema';

const PHONE = '03 4720 3323';

// Source: pages/services.tsx
export const SERVICES_FAQS: FaqItem[] = [
  {
    q: 'What tube sizes can you bend?',
    a: 'We do CNC tube bending up to 28mm OD, with ±0.5mm and 0.15° accuracy and bend radius as tight as 2x OD. We work from STL and STEP files.',
  },
  {
    q: 'What size hydraulic hoses can you crimp?',
    a: 'We crimp hydraulic hose up to 2" diameter, including multi-braid hose. We can handle large quantities and provide professional packing.',
  },
  {
    q: 'What flaring and tube end assembly do you do?',
    a: 'JIC 37° flaring in imperial and metric, from 3/8" to 1" or 10mm to 28mm. We also assemble metric and imperial cutting ring ends and ORFS ends.',
  },
  {
    q: 'How high a pressure can you test to?',
    a: 'Hydrostatic testing goes up to 15,000psi. We test hydraulic hoses, tubes, valves, cylinders and manifolds.',
  },
  {
    q: 'Do you do laser cutting and sheet metal bending?',
    a: 'Yes. We have a fibre laser for sheet metal and tube cutting, up to 16mm sheet metal, including complex shapes. Our press does sheet metal bending of long lengths and plates up to 12mm thick.',
  },
];

// Source: pages/suite360.tsx (the product descriptions) and the Hose360 / Tube360 pages
export const SUITE360_FAQS: FaqItem[] = [
  {
    q: 'What is Suite360?',
    a: 'Suite360 is FluidPower Group\'s set of online builders: Hose360 for hydraulic hose assemblies, Trac360 for tractor hydraulic kits, Function360 for hydraulic function kits and Tube360 for bent steel tube.',
  },
  {
    q: 'What can I build with Hose360?',
    a: 'Custom hydraulic hose assemblies. Choose the hose size, end fittings, cut length and quantity, and see your price as you build.',
  },
  {
    q: 'What does Trac360 do?',
    a: 'Trac360 configures your tractor\'s hydraulic valve setup step by step. Choose your tractor model, valve location and operation type to get a complete solution.',
  },
  {
    q: 'What is in a Function360 kit?',
    a: 'You can choose from a solenoid diverter valve, quick couplings, adaptors, hydraulic hoses, electrical wiring and mounting brackets to build a complete solution.',
  },
  {
    q: 'How does Tube360 work?',
    a: 'Design custom CNC-bent steel tubes online: choose your tube, ends and bends for an instant price. Or upload your drawing (STEP, IGES, DXF, PDF and more) and we\'ll email you a quote within 1 business day.',
  },
];

// Source: pages/contact.tsx, ItemsContact.tsx, pages/hydraulic-hoses-wangaratta.tsx,
// and the checkout "Pick up from our store" option (lib/invoice/invoice-config.ts)
export const CONTACT_FAQS: FaqItem[] = [
  {
    q: 'How do I contact FluidPower Group?',
    a: `Call sales on ${PHONE}. Email info@fluidpowergroup.com.au for general queries and orders@fluidpowergroup.com.au for order queries.`,
  },
  {
    q: 'Can I text you photos of a part?',
    a: 'Yes. Text or MMS 0409 517 333 to share technical details or part photos. This number is for text and MMS only, so please do not call it.',
  },
  {
    q: 'When are you open and where are you?',
    a: 'We are at 44a Murrell Street, Wangaratta VIC 3677, open Monday to Friday 8:00am to 5:00pm and Saturday and Sunday 9:00am to 5:00pm. Walk-ins are welcome.',
  },
  {
    q: 'Can I pick up my order from your store?',
    a: 'Yes. Choose "Pick up from our store" at checkout; it is free. Pay online, and you will receive an email when your order is ready. Please wait for that email before you come in, and bring your order number or confirmation email.',
  },
  {
    q: 'How much is shipping?',
    a: 'Shipping is a flat A$12.85 per order (GST added at checkout). Orders placed before 4pm on weekdays are dispatched the same day, but not on weekends or public holidays. Tubes longer than 1 metre ship at a flat A$80, which is the actual freight cost.',
  },
];

// Source: components/views/About/HeaderAbout.tsx and pages/hydraulic-hoses-wangaratta.tsx
export const ABOUT_FAQS: FaqItem[] = [
  {
    q: 'What does FluidPower Group sell?',
    a: 'A wide range of hydraulic hose and fittings, adaptors, hydraulic tubes and the other parts needed in the fluid and hydraulic industry.',
  },
  {
    q: 'What are your main services?',
    a: 'Tube bending, flaring and cutting ring assembly, pressure testing and hose crimping.',
  },
  {
    q: 'Do you design hydraulic systems?',
    a: 'Yes. We design and build hydraulic systems and circuits to your needs and requirements, and we offer design and drafting services.',
  },
  {
    q: 'Do you offer mobile or on-site hose repairs?',
    a: 'Not at the moment. We are a workshop-based business: walk-ins are welcome at 44a Murrell Street, Wangaratta, or you can build your hose or tube online and we will make it up and send it.',
  },
];

// Source: pages/hydraulic-hoses-wangaratta.tsx (supply FAQ) and the catalogue meta description
export const CATALOGUE_FAQS: FaqItem[] = [
  {
    q: 'Which fittings and adapters do you supply?',
    a: 'We supply JIC, BSP, ORFS, metric and SAE flange fittings and adapters, plus hoses, steel tubes, valves and quick couplings.',
  },
  {
    q: 'Can I order a custom hose rather than buying parts?',
    a: 'Yes. Hose360 lets you choose the hose, fittings and length and shows your price as you build. See Suite360 for the other builders.',
  },
  {
    q: 'How much is shipping?',
    a: 'Shipping is a flat A$12.85 per order (GST added at checkout), and orders placed before 4pm on weekdays are dispatched the same day. Tubes longer than 1 metre ship at a flat A$80, which is the actual freight cost.',
  },
  {
    q: 'Can I collect my order instead?',
    a: 'Yes. Choose "Pick up from our store" at checkout; it is free. Pay online, wait for our order-ready email before you come in, and bring your order number or confirmation email.',
  },
];

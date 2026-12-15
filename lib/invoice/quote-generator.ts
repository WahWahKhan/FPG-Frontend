// lib/invoice/quote-generator.ts
//
// Invoice Builder quotation. Same landscape branded layout as the tax invoice
// (./branded-pdf); only the title, meta cells and panels differ.

import jsPDF from 'jspdf';
import { QuoteData } from './quote-types';
import { COMPANY_INFO } from './invoice-config';
import { renderBrandedDocument, formatDocDate, money, pickupParty, freightRow } from './branded-pdf';

const join = (...parts: (string | undefined | null)[]) =>
  parts.map(p => (p || '').trim()).filter(Boolean).join(' ');

export const generateQuotePDF = (quoteData: QuoteData): jsPDF => {
  const c = quoteData.customer;
  const ship = quoteData.shippingAddress || {
    company: c.company,
    address: c.address,
    suburb: c.suburb,
    state: c.state,
    postcode: c.postcode,
    phone: c.phone,
  };

  const totalsRows = [{ label: 'Subtotal', value: money(quoteData.subtotal) }];
  if (quoteData.discount > 0) {
    totalsRows.push({
      label: `Discount (${Math.round(quoteData.discount)}%)`,
      value: `-${money(quoteData.discountAmount)}`,
    });
  }
  totalsRows.push(freightRow(quoteData.shippingCharge, quoteData.fulfilment));
  totalsRows.push({ label: 'GST 10%', value: money(quoteData.gst) });

  const meta = [
    { label: 'Quote No.', value: quoteData.quoteNumber },
    { label: 'Date', value: formatDocDate(quoteData.quoteDate) },
    { label: 'Valid Until', value: formatDocDate(quoteData.expiryDate) },
    quoteData.sourceRef
      ? { label: 'Your Ref', value: quoteData.sourceRef, highlight: true }
      : { label: 'PO No.', value: quoteData.poNumber || 'N/A', highlight: true },
  ];

  const detailsRows = [
    { label: 'Contact', value: c.name },
    { label: 'Email', value: c.email },
    { label: 'Phone', value: ship.phone || c.phone },
    { label: 'Valid for', value: quoteData.manualExpiryDate ? 'Custom' : quoteData.quoteValidFor },
  ];
  if (quoteData.sourceRef && quoteData.poNumber && quoteData.poNumber !== 'N/A') {
    detailsRows.push({ label: 'PO No.', value: quoteData.poNumber });
  }

  const terms = [
    `Prices are subject to change after ${formatDocDate(quoteData.expiryDate)}. GST is included in the total shown.`,
    `To accept this quote, reply to ${COMPANY_INFO.email} or call ${COMPANY_INFO.phone} quoting ${quoteData.quoteNumber}.`,
    quoteData.notes && quoteData.notes.trim() ? `\nNotes: ${quoteData.notes.trim()}` : '',
  ].filter(Boolean).join(' ');

  return renderBrandedDocument({
    title: 'Quotation',
    docNumber: quoteData.quoteNumber,
    meta,
    billTo: {
      heading: 'Quote For',
      name: c.company || c.name,
      lines: [
        c.company && c.name ? `Attn: ${c.name}` : '',
        c.address,
        join(c.suburb, c.state, c.postcode),
        'Australia',
      ],
    },
    shipTo: quoteData.fulfilment === 'pickup'
      ? pickupParty()
      : {
          heading: 'Deliver To',
          name: ship.company || c.name,
          lines: [ship.address, join(ship.suburb, ship.state, ship.postcode), 'Australia'],
        },
    details: { heading: 'Contact & Validity', rows: detailsRows },
    items: quoteData.items,
    infoPanel: {
      heading: 'Quotation Validity',
      lines: [
        { text: `Valid until ${formatDocDate(quoteData.expiryDate)}`, bold: true },
        { text: 'This is a quotation, not a tax invoice.' },
        { text: 'A tax invoice is issued once the order is confirmed.' },
      ],
    },
    termsPanel: { heading: 'Terms & Notes', text: terms },
    totals: { rows: totalsRows, grandLabel: 'Quote Total (AUD)', grandValue: money(quoteData.total) },
    tagline: 'Thank you for the opportunity',
  });
};

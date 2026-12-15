// lib/invoice/invoice-generator.ts
//
// Invoice Builder tax invoice. Layout lives in ./branded-pdf (landscape A4,
// website colours, diagonal watermark) and is shared with the quotation.

import jsPDF from 'jspdf';
import { SupplierInvoiceData } from './invoice-types';
import { COMPANY_INFO } from './invoice-config';
import { renderBrandedDocument, formatDocDate, money, pickupParty, freightRow } from './branded-pdf';

const join = (...parts: (string | undefined | null)[]) =>
  parts.map(p => (p || '').trim()).filter(Boolean).join(' ');

export const generateInvoicePDF = (invoiceData: SupplierInvoiceData): jsPDF => {
  const c = invoiceData.customer;
  const ship = invoiceData.shippingAddress || {
    company: c.company,
    address: c.address,
    suburb: c.suburb,
    state: c.state,
    postcode: c.postcode,
    phone: c.phone,
  };

  const totalsRows = [{ label: 'Subtotal', value: money(invoiceData.subtotal) }];
  if (invoiceData.discount > 0) {
    totalsRows.push({
      label: `Discount (${Math.round(invoiceData.discount)}%)`,
      value: `-${money(invoiceData.discountAmount)}`,
    });
  }
  totalsRows.push(freightRow(invoiceData.shippingCharge, invoiceData.fulfilment));
  totalsRows.push({ label: 'GST 10%', value: money(invoiceData.gst) });

  const terms = [
    `Payment terms: ${invoiceData.paymentTerms || COMPANY_INFO.defaultPaymentTerms}. Payment due by ${formatDocDate(invoiceData.dueDate)}.`,
    invoiceData.notes && invoiceData.notes.trim() ? `\nNotes: ${invoiceData.notes.trim()}` : '',
  ].filter(Boolean).join(' ');

  return renderBrandedDocument({
    title: 'Tax Invoice',
    docNumber: invoiceData.invoiceNumber,
    meta: [
      { label: 'Invoice No.', value: invoiceData.invoiceNumber },
      { label: 'Date', value: formatDocDate(invoiceData.invoiceDate) },
      { label: 'Due Date', value: formatDocDate(invoiceData.dueDate) },
      { label: 'PO No.', value: invoiceData.poNumber || 'N/A', highlight: true },
    ],
    billTo: {
      heading: 'Bill To',
      name: c.company || c.name,
      lines: [
        c.company && c.name ? `Attn: ${c.name}` : '',
        c.address,
        join(c.suburb, c.state, c.postcode),
        'Australia',
      ],
    },
    shipTo: invoiceData.fulfilment === 'pickup'
      ? pickupParty()
      : {
          heading: 'Deliver To',
          name: ship.company || c.name,
          lines: [ship.address, join(ship.suburb, ship.state, ship.postcode), 'Australia'],
        },
    details: {
      heading: 'Contact & Terms',
      rows: [
        { label: 'Contact', value: c.name },
        { label: 'Email', value: c.email },
        { label: 'Phone', value: ship.phone || c.phone },
        { label: 'Terms', value: invoiceData.paymentTerms },
      ],
    },
    items: invoiceData.items,
    infoPanel: {
      heading: 'How to Pay',
      lines: [
        { text: 'Electronic Funds Transfer (preferred)', bold: true },
        { text: `Account name: ${COMPANY_INFO.bankDetails.accountName}` },
        { text: `BSB: ${COMPANY_INFO.bankDetails.bsb}   Account: ${COMPANY_INFO.bankDetails.accountNumber}` },
        { text: `Reference: ${invoiceData.invoiceNumber}` },
      ],
    },
    termsPanel: { heading: 'Terms & Notes', text: terms },
    totals: { rows: totalsRows, grandLabel: 'Total Due (AUD)', grandValue: money(invoiceData.total) },
  });
};

export const calculateDueDate = (invoiceDate: string, paymentTerms: string): string => {
  const date = new Date(invoiceDate);

  switch (paymentTerms) {
    case 'EOM 30':
      const endOfMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0);
      endOfMonth.setDate(endOfMonth.getDate() + 30);
      return endOfMonth.toISOString().split('T')[0];
    case 'Net 15':
      date.setDate(date.getDate() + 15);
      return date.toISOString().split('T')[0];
    case 'Net 30':
      date.setDate(date.getDate() + 30);
      return date.toISOString().split('T')[0];
    case 'Net 60':
      date.setDate(date.getDate() + 60);
      return date.toISOString().split('T')[0];
    case 'COD':
      return invoiceDate;
    default:
      return invoiceDate;
  }
};

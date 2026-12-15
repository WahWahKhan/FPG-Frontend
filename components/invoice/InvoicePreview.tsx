// components/invoice/InvoicePreview.tsx
//
// On-screen preview styled like the generated PDF (lib/invoice/branded-pdf.ts):
// gold/black rule, black table header, gold total. Stacks on phones.

import React from 'react';
import { SupplierInvoiceData } from '../../lib/invoice';
import { COMPANY_INFO } from '../../lib/invoice';

interface InvoicePreviewProps {
  invoiceData: SupplierInvoiceData;
  isQuoteMode?: boolean;
}

const money = (n: number) =>
  `$${(n || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function InvoicePreview({ invoiceData, isQuoteMode = false }: InvoicePreviewProps) {
  const c = invoiceData.customer;
  const isPickup = invoiceData.fulfilment === 'pickup';
  return (
    <div className="bg-white rounded-2xl shadow-sm ring-1 ring-zinc-200 p-4 sm:p-6">
      <h2 className="text-lg sm:text-xl font-bold mb-4 text-zinc-900">{isQuoteMode ? 'Quotation' : 'Invoice'} Preview</h2>

      <div className="relative overflow-hidden rounded-xl border border-zinc-200 bg-white">
        <span className="absolute inset-x-0 top-0 h-1 bg-primary" aria-hidden="true" />
        {/* Watermark, as on the PDF */}
        <span
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-[28deg] whitespace-nowrap text-5xl sm:text-7xl font-black tracking-widest text-primary/10 select-none"
          aria-hidden="true"
        >
          FLUIDPOWER GROUP
        </span>

        <div className="relative p-4 sm:p-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:justify-between gap-4">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-zinc-900">{COMPANY_INFO.name}</h3>
              <p className="text-xs sm:text-sm text-zinc-600 mt-1">ABN {COMPANY_INFO.abn}</p>
              <p className="text-xs sm:text-sm text-zinc-600">{COMPANY_INFO.address.street}, {COMPANY_INFO.address.suburb} {COMPANY_INFO.address.state} {COMPANY_INFO.address.postcode}</p>
            </div>
            <div className="sm:text-right">
              <h3 className="text-2xl sm:text-3xl font-black tracking-wider text-zinc-900">{isQuoteMode ? 'QUOTATION' : 'TAX INVOICE'}</h3>
              <dl className="mt-2 grid grid-cols-[auto,1fr] sm:grid-cols-2 gap-x-4 gap-y-0.5 text-xs sm:text-sm text-zinc-700 sm:justify-items-end">
                <dt className="text-zinc-500">{isQuoteMode ? 'Quote' : 'Invoice'} no.</dt><dd className="font-mono break-all">{invoiceData.invoiceNumber}</dd>
                <dt className="text-zinc-500">Date</dt><dd>{invoiceData.invoiceDate}</dd>
                <dt className="text-zinc-500">{isQuoteMode ? 'Valid until' : 'Due'}</dt><dd>{invoiceData.dueDate}</dd>
                {invoiceData.poNumber && invoiceData.poNumber !== 'N/A' && (
                  <><dt className="text-zinc-500">PO no.</dt><dd>{invoiceData.poNumber}</dd></>
                )}
              </dl>
            </div>
          </div>

          <div className="my-4 flex h-1">
            <span className="w-1/4 bg-primary" />
            <span className="flex-1 bg-zinc-900" />
          </div>

          {/* Customer + delivery / pickup */}
          <div className="mb-4 grid gap-4 sm:grid-cols-2">
            <div>
              <h4 className="text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-500 mb-1">{isQuoteMode ? 'Quote for' : 'Bill to'}</h4>
              <p className="text-sm font-semibold text-zinc-900">{c.company || c.name || '—'}</p>
              {c.company && c.name && <p className="text-sm text-zinc-700">Attn: {c.name}</p>}
              <p className="text-sm text-zinc-700">{c.address}</p>
              <p className="text-sm text-zinc-700">{[c.suburb, c.state, c.postcode].filter(Boolean).join(' ')}</p>
            </div>
            {isPickup && (
              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-500 mb-1">Pick up from</h4>
                <p className="text-sm font-semibold text-zinc-900">{COMPANY_INFO.name}</p>
                <p className="text-sm text-zinc-700">{COMPANY_INFO.address.street}</p>
                <p className="text-sm text-zinc-700">{COMPANY_INFO.address.suburb} {COMPANY_INFO.address.state} {COMPANY_INFO.address.postcode}</p>
                {COMPANY_INFO.pickup.hours.map(h => (
                  <p key={h.days} className="text-xs text-zinc-600">{h.days}: {h.time}</p>
                ))}
              </div>
            )}
          </div>

          {/* Items */}
          <div className="overflow-x-auto">
            <table className="w-full mb-4">
              <thead className="bg-zinc-900">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wider text-white">Product</th>
                  <th className="px-3 py-2 text-center text-xs font-semibold uppercase tracking-wider text-white">Qty</th>
                  <th className="hidden sm:table-cell px-3 py-2 text-right text-xs font-semibold uppercase tracking-wider text-white">Unit price</th>
                  <th className="px-3 py-2 text-right text-xs font-semibold uppercase tracking-wider text-white">Amount</th>
                </tr>
              </thead>
              <tbody>
                {invoiceData.items.map((item, index) => (
                  <tr key={index} className={`border-b border-zinc-100 ${index % 2 === 0 ? 'bg-amber-50/60' : ''}`}>
                    <td className="px-3 py-2 text-left align-top">
                      <div className="text-sm font-medium text-zinc-900">{item.name}</div>
                      {item.partNumber && <div className="text-xs text-zinc-500">Part No: {item.partNumber}</div>}
                      {item.description && item.description.trim() && (
                        <div className="text-xs text-zinc-500 italic mt-1 whitespace-pre-wrap">{item.description}</div>
                      )}
                    </td>
                    <td className="px-3 py-2 text-center text-sm text-zinc-700 align-middle">{item.quantity}</td>
                    <td className="hidden sm:table-cell px-3 py-2 text-right text-sm text-zinc-700 align-middle">{money(item.unitPrice)}</td>
                    <td className="px-3 py-2 text-right text-sm font-semibold text-zinc-900 align-middle">{money(item.subtotal)}</td>
                  </tr>
                ))}
                {invoiceData.items.length === 0 && (
                  <tr><td colSpan={4} className="px-3 py-6 text-center text-sm text-zinc-400">No items yet</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Payment / notes + totals */}
          <div className="flex flex-col-reverse md:flex-row md:justify-between gap-4">
            <div className="md:max-w-xs border-l-4 border-primary bg-zinc-50 px-3 py-2 rounded-r-lg">
              {isQuoteMode ? (
                <>
                  <h4 className="text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-500 mb-1">Quotation validity</h4>
                  <p className="text-xs text-zinc-700">Valid until {invoiceData.dueDate}</p>
                </>
              ) : (
                <>
                  <h4 className="text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-500 mb-1">How to pay</h4>
                  <p className="text-xs text-zinc-700">Account: {COMPANY_INFO.bankDetails.accountName}</p>
                  <p className="text-xs text-zinc-700">BSB {COMPANY_INFO.bankDetails.bsb} · Acc {COMPANY_INFO.bankDetails.accountNumber}</p>
                  <p className="text-xs text-zinc-700 mt-1">Terms: {invoiceData.paymentTerms}</p>
                </>
              )}
              {invoiceData.notes && (
                <p className="text-xs text-zinc-700 mt-2"><span className="font-semibold">Notes:</span> {invoiceData.notes}</p>
              )}
            </div>

            <div className="w-full md:w-72">
              <Row label="Subtotal" value={money(invoiceData.subtotal)} />
              {invoiceData.discount > 0 && (
                <Row label={`Discount (${invoiceData.discount}%)`} value={`-${money(invoiceData.discountAmount)}`} danger />
              )}
              {isPickup
                ? <Row label="Freight" value="Pickup" />
                : <Row label="Shipping" value={invoiceData.shippingCharge === 0 ? 'Free' : money(invoiceData.shippingCharge)} />}
              <Row label="GST 10%" value={money(invoiceData.gst)} />
              <div className="mt-2 flex items-center justify-between rounded-lg bg-primary px-3 py-2.5">
                <span className="text-xs font-bold uppercase tracking-[0.15em] text-zinc-900">{isQuoteMode ? 'Quote total' : 'Total due'} (AUD)</span>
                <span className="text-lg font-black text-zinc-900">{money(invoiceData.total)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, danger }: { label: string; value: string; danger?: boolean }) {
  return (
    <div className="flex justify-between py-1 text-sm">
      <span className="text-zinc-600">{label}</span>
      <span className={`font-semibold ${danger ? 'text-red-600' : 'text-zinc-900'}`}>{value}</span>
    </div>
  );
}

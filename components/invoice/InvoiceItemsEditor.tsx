// components/invoice/InvoiceItemsEditor.tsx

import React, { useState } from 'react';
import { InvoiceLineItem } from '../../lib/invoice';

interface InvoiceItemsEditorProps {
  items: InvoiceLineItem[];
  onItemsChange: (items: InvoiceLineItem[]) => void;
}

const money = (n: number) =>
  `$${(n || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function InvoiceItemsEditor({ items, onItemsChange }: InvoiceItemsEditorProps) {
  const [expandedDescriptions, setExpandedDescriptions] = useState<{ [key: string]: boolean }>({});

  const handleQuantityChange = (index: number, quantity: number) => {
    const updated = [...items];
    updated[index].quantity = Math.max(1, quantity);
    updated[index].subtotal = updated[index].quantity * updated[index].unitPrice;
    onItemsChange(updated);
  };

  const handlePriceChange = (index: number, price: number) => {
    const updated = [...items];
    updated[index].unitPrice = Math.max(0, price);
    updated[index].subtotal = updated[index].quantity * updated[index].unitPrice;
    onItemsChange(updated);
  };

  const handleDescriptionChange = (index: number, description: string) => {
    const updated = [...items];
    updated[index].description = description;
    onItemsChange(updated);
  };

  const toggleDescription = (itemId: string) => {
    setExpandedDescriptions(prev => ({
      ...prev,
      [itemId]: !prev[itemId]
    }));
  };

  const handleRemoveItem = (index: number) => {
    if (items.length === 1) {
      alert('Cannot remove last item. Invoice must have at least one item.');
      return;
    }
    onItemsChange(items.filter((_, i) => i !== index));
  };

  const inputBase = 'border border-zinc-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent';

  const renderRemoveButton = (index: number) => (
    <button
      onClick={() => handleRemoveItem(index)}
      className="p-2 rounded-lg border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 transition-colors"
      aria-label="Remove item"
    >
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
      </svg>
    </button>
  );

  const renderDescriptionToggle = (item: InvoiceLineItem) => (
    <button
      onClick={() => toggleDescription(item.id)}
      className={`p-1 rounded hover:bg-zinc-200 transition-colors ${expandedDescriptions[item.id] ? 'bg-amber-100' : ''}`}
      title="Toggle description"
      aria-label="Toggle description"
    >
      <svg
        className={`w-4 h-4 transition-transform ${expandedDescriptions[item.id] ? 'rotate-90' : ''}`}
        fill="none" stroke="currentColor" viewBox="0 0 24 24"
      >
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
      </svg>
    </button>
  );

  const renderDescriptionBox = (item: InvoiceLineItem, index: number) => (
    <textarea
      value={item.description || ''}
      onChange={(e) => handleDescriptionChange(index, e.target.value)}
      placeholder="Add product description (e.g., specifications, notes, technical details...)"
      rows={3}
      className={`w-full px-3 py-2 text-sm resize-none bg-white ${inputBase}`}
    />
  );

  return (
    <div className="bg-white rounded-2xl shadow-sm ring-1 ring-zinc-200 p-4 sm:p-6">
      <div className="flex items-baseline justify-between mb-4">
        <h2 className="text-lg sm:text-xl font-bold text-zinc-900">Line Items</h2>
        <span className="text-xs font-semibold text-zinc-500">{items.length} item{items.length !== 1 ? 's' : ''}</span>
      </div>

      {items.length === 0 && (
        <p className="rounded-xl border border-dashed border-zinc-300 px-4 py-6 text-center text-sm text-zinc-500">
          No items yet. Add products from the catalogue.
        </p>
      )}

      {/* Tablet/desktop table */}
      {items.length > 0 && (
        <div className="hidden md:block overflow-x-auto rounded-xl ring-1 ring-zinc-200">
          <table className="w-full">
            <thead className="bg-zinc-900">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-white">Product</th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-white">Qty</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-white">Unit Price</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-white">Amount</th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-white"><span className="sr-only">Remove</span></th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => (
                <React.Fragment key={item.id}>
                  <tr className="border-b border-zinc-100 hover:bg-zinc-50">
                    <td className="px-4 py-3 text-left">
                      <div className="flex items-center gap-2">
                        {renderDescriptionToggle(item)}
                        <span className="text-sm text-zinc-900 font-medium">{item.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <input
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(e) => handleQuantityChange(index, parseInt(e.target.value) || 1)}
                        className={`w-20 px-2 py-1.5 text-center ${inputBase}`}
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.unitPrice}
                        onChange={(e) => handlePriceChange(index, parseFloat(e.target.value) || 0)}
                        className={`w-28 px-2 py-1.5 text-right ${inputBase}`}
                      />
                    </td>
                    <td className="px-4 py-3 text-right text-sm font-semibold text-zinc-900">{money(item.subtotal)}</td>
                    <td className="px-4 py-3 text-center">{renderRemoveButton(index)}</td>
                  </tr>
                  {expandedDescriptions[item.id] && (
                    <tr className="bg-amber-50/60">
                      <td colSpan={5} className="px-4 py-3">
                        {renderDescriptionBox(item, index)}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Phone cards */}
      {items.length > 0 && (
        <ul className="md:hidden space-y-3">
          {items.map((item, index) => (
            <li key={item.id} className="rounded-xl ring-1 ring-zinc-200 p-3">
              <div className="flex items-start gap-2">
                {renderDescriptionToggle(item)}
                <p className="flex-1 text-sm font-semibold text-zinc-900">{item.name}</p>
                {renderRemoveButton(index)}
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 items-end">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Qty
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    value={item.quantity}
                    onChange={(e) => handleQuantityChange(index, parseInt(e.target.value) || 1)}
                    className={`mt-1 w-full px-2 py-2 text-center text-base text-zinc-900 ${inputBase}`}
                  />
                </label>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Unit price
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    value={item.unitPrice}
                    onChange={(e) => handlePriceChange(index, parseFloat(e.target.value) || 0)}
                    className={`mt-1 w-full px-2 py-2 text-right text-base text-zinc-900 ${inputBase}`}
                  />
                </label>
                <div className="text-right">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Amount</p>
                  <p className="mt-1 py-2 text-base font-bold text-zinc-900">{money(item.subtotal)}</p>
                </div>
              </div>
              {expandedDescriptions[item.id] && (
                <div className="mt-3">{renderDescriptionBox(item, index)}</div>
              )}
            </li>
          ))}
        </ul>
      )}

      <p className="mt-4 text-xs sm:text-sm text-zinc-500">
        <strong className="text-zinc-700">Tip:</strong> tap the arrow (►) next to a product to add a description that will appear on the PDF.
      </p>
    </div>
  );
}

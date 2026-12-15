// components/invoice/InvoiceItemsEditor.tsx

import React, { useState } from 'react';
import { InvoiceLineItem } from '../../lib/invoice';
import AddCustomItemForm from './AddCustomItemForm';

interface InvoiceItemsEditorProps {
  items: InvoiceLineItem[];
  onItemsChange: (items: InvoiceLineItem[]) => void;
  onAddCustomItem?: (item: InvoiceLineItem) => void;
}

const money = (n: number) =>
  `$${(n || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function InvoiceItemsEditor({ items, onItemsChange, onAddCustomItem }: InvoiceItemsEditorProps) {
  const [expandedDescriptions, setExpandedDescriptions] = useState<{ [key: string]: boolean }>({});

  // Every edit makes a NEW line object. The lines used to be changed in place,
  // and the last generated invoice/quote holds the same objects, so editing a
  // line after Generate changed the emailed PDF's lines but not its totals.
  const updateItem = (index: number, patch: Partial<InvoiceLineItem>) => {
    onItemsChange(items.map((item, i) => {
      if (i !== index) return item;
      const next = { ...item, ...patch };
      next.subtotal = next.quantity * next.unitPrice;
      return next;
    }));
  };

  const handleQuantityChange = (index: number, quantity: number) =>
    updateItem(index, { quantity: Math.max(1, quantity) });

  const handlePriceChange = (index: number, price: number) =>
    updateItem(index, { unitPrice: Math.max(0, price) });

  const handleDescriptionChange = (index: number, description: string) =>
    updateItem(index, { description });

  // Custom items only: their name (the required description) and part number
  // stay editable. The name can't be left empty, so the PDF never prints a
  // blank line.
  const handleNameChange = (index: number, name: string) =>
    updateItem(index, { name });

  const handleNameBlur = (index: number) => {
    if (!items[index]?.name.trim()) updateItem(index, { name: 'Custom item' });
  };

  const handlePartNumberChange = (index: number, partNumber: string) =>
    updateItem(index, { partNumber: partNumber || undefined });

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

  const customBadge = (
    <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800">
      Custom
    </span>
  );

  // Product name cell. Catalogue lines show the name (+ part number if any);
  // custom lines get inputs for the description and part number.
  const renderNameCell = (item: InvoiceLineItem, index: number) => {
    if (!item.isCustom) {
      return (
        <div className="min-w-0">
          <span className="text-sm text-zinc-900 font-medium">{item.name}</span>
          {item.partNumber && <span className="block text-xs text-zinc-500">Part No: {item.partNumber}</span>}
        </div>
      );
    }
    return (
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-center gap-2">
          {customBadge}
          <input
            type="text"
            value={item.name}
            onChange={(e) => handleNameChange(index, e.target.value)}
            onBlur={() => handleNameBlur(index)}
            aria-label="Custom item description"
            className={`w-full min-w-0 px-2 py-1.5 text-sm font-medium text-zinc-900 ${inputBase}`}
          />
        </div>
        <input
          type="text"
          value={item.partNumber || ''}
          onChange={(e) => handlePartNumberChange(index, e.target.value)}
          placeholder="Part number (optional)"
          aria-label="Custom item part number"
          className={`w-full px-2 py-1 text-xs text-zinc-700 ${inputBase}`}
        />
      </div>
    );
  };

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
          No items yet. Add products from the catalogue, or add a custom item below.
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
                        {renderNameCell(item, index)}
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
                <div className="flex-1 min-w-0">
                  {item.isCustom ? renderNameCell(item, index) : (
                    <>
                      <p className="text-sm font-semibold text-zinc-900">{item.name}</p>
                      {item.partNumber && <p className="text-xs text-zinc-500">Part No: {item.partNumber}</p>}
                    </>
                  )}
                </div>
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

      {onAddCustomItem && (
        <div className="mt-4 py-1">
          <AddCustomItemForm onAdd={onAddCustomItem} />
        </div>
      )}

      <p className="mt-4 text-xs sm:text-sm text-zinc-500">
        <strong className="text-zinc-700">Tip:</strong> tap the arrow (►) next to a product to add a description that will appear on the PDF.
      </p>
    </div>
  );
}

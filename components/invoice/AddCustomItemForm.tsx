// components/invoice/AddCustomItemForm.tsx
//
// "Add custom item" for the Invoice Builder: a line typed in by staff (a part
// that is not in the catalogue, labour, a one-off charge...). It is saved only
// with that invoice or quote and is never added to the product catalogue.
// GST applies like every other line. No cost price or supplier fields.

import React, { useState } from 'react';
import { InvoiceLineItem } from '../../lib/invoice';

interface AddCustomItemFormProps {
  onAdd: (item: InvoiceLineItem) => void;
}

const INPUT =
  'w-full px-3 py-2.5 text-base sm:text-sm border border-zinc-300 rounded-lg bg-white focus:ring-2 focus:ring-primary focus:border-transparent';
const LABEL = 'block text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-1';

const newCustomId = () => `custom-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export default function AddCustomItemForm({ onAdd }: AddCustomItemFormProps) {
  const [open, setOpen] = useState(false);
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unitPrice, setUnitPrice] = useState('');
  const [partNumber, setPartNumber] = useState('');
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setDescription('');
    setQuantity('1');
    setUnitPrice('');
    setPartNumber('');
    setError(null);
  };

  const handleAdd = () => {
    const name = description.trim();
    const qty = Math.floor(Number(quantity));
    const price = Number(unitPrice);
    if (!name) return setError('Enter a description.');
    if (!Number.isFinite(qty) || qty < 1) return setError('Quantity must be 1 or more.');
    if (unitPrice.trim() === '' || !Number.isFinite(price) || price < 0) return setError('Enter a unit price (0 or more).');

    const unit = Math.round(price * 100) / 100;
    onAdd({
      id: newCustomId(),
      name,
      description: '',
      quantity: qty,
      unitPrice: unit,
      subtotal: qty * unit,
      isCustom: true,
      partNumber: partNumber.trim() || undefined,
    });
    reset();
    setOpen(false);
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="glass-btn glass-btn-ink inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
        Add custom item
      </button>
    );
  }

  return (
    <div className="rounded-xl border-2 border-dashed border-primary bg-amber-50/60 p-4">
      <p className="text-sm font-bold text-zinc-900">Custom item</p>
      <p className="text-xs text-zinc-500 mb-3">Saved only with this invoice or quote. It is not added to the product catalogue. GST applies.</p>
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        <label className="col-span-2 md:col-span-3">
          <span className={LABEL}>Description *</span>
          <input
            type="text"
            value={description}
            onChange={e => setDescription(e.target.value)}
            placeholder="e.g. Labour: fit hydraulic hoses"
            className={INPUT}
            autoFocus
          />
        </label>
        <label className="col-span-2 md:col-span-3">
          <span className={LABEL}>Part number (optional)</span>
          <input
            type="text"
            value={partNumber}
            onChange={e => setPartNumber(e.target.value)}
            placeholder="e.g. ABC-123"
            className={INPUT}
          />
        </label>
        <label className="col-span-1 md:col-span-2">
          <span className={LABEL}>Quantity</span>
          <input
            type="number"
            inputMode="numeric"
            min="1"
            step="1"
            value={quantity}
            onChange={e => setQuantity(e.target.value)}
            className={`${INPUT} text-center`}
          />
        </label>
        <label className="col-span-1 md:col-span-2">
          <span className={LABEL}>Unit price ex GST ($)</span>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={unitPrice}
            onChange={e => setUnitPrice(e.target.value)}
            placeholder="0.00"
            className={`${INPUT} text-right`}
          />
        </label>
        <div className="col-span-2 md:col-span-2 flex items-end gap-2">
          <button
            type="button"
            onClick={handleAdd}
            className="glass-btn glass-btn-gold flex-1 rounded-full px-4 py-2.5 text-sm font-bold"
          >
            Add item
          </button>
          <button
            type="button"
            onClick={() => { reset(); setOpen(false); }}
            className="glass-btn rounded-full px-4 py-2.5 text-sm font-semibold"
          >
            Cancel
          </button>
        </div>
      </div>
      {error && <p className="mt-2 text-sm font-medium text-red-600" role="alert">{error}</p>}
    </div>
  );
}

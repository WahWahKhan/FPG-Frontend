// pages/invoice-builder.tsx

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { IItemCart } from '../types/cart';
import { separateCartItems } from '../utils/cart-helpers';
import {
  InvoiceCustomer,
  InvoiceShippingAddress,
  InvoiceLineItem,
  SupplierInvoiceData,
  PaymentTerm,
  Fulfilment,
  generateInvoicePDF,
  calculateDueDate,
  INVOICE_CONFIG
} from '../lib/invoice';
import { QuoteData, QuoteValidityTerm, calculateExpiryDate } from '../lib/invoice/quote-types';
import { generateQuotePDF } from '../lib/invoice/quote-generator';
import CustomerDetailsForm from '../components/invoice/CustomerDetailsForm';
import InvoiceItemsEditor from '../components/invoice/InvoiceItemsEditor';
import InvoicePreview from '../components/invoice/InvoicePreview';
import InvoiceControls from '../components/invoice/InvoiceControls';
import QuoteControls from '../components/invoice/QuoteControls';
import ProductSearchWidget from '../components/invoice/ProductSearchWidget';
import InvoiceTrackingTable from '../components/invoice/InvoiceTrackingTable';
import CustomerDirectory from '../components/invoice/CustomerDirectory';
import StaffGate from '../components/invoice/StaffGate';
import SectionCard from '../components/invoice/SectionCard';

const SHEET_ID = process.env.NEXT_PUBLIC_INVOICE_SHEET_ID || '';

// Staff-only page: the builder (and its customer-data API calls) only mounts
// after the staff passphrase is accepted. See lib/staffAuth.ts.
export default function InvoiceBuilderPage() {
  return (
    <StaffGate>
      <InvoiceBuilder />
    </StaffGate>
  );
}

function InvoiceBuilder() {
  const router = useRouter();
  const [items, setItems] = useState<InvoiceLineItem[]>([]);
  const [customer, setCustomer] = useState<InvoiceCustomer>({
    name: '',
    company: '',
    email: '',
    phone: '',
    address: '',
    suburb: '',
    state: '',
    postcode: ''
  });
  const [shippingAddress, setShippingAddress] = useState<InvoiceShippingAddress | null>(null);
  const [poNumber, setPONumber] = useState('');
  const [paymentTerms, setPaymentTerms] = useState<PaymentTerm>('EOM 30');
  const [discount, setDiscount] = useState(0);
  const [shippingCharge, setShippingCharge] = useState(-1);
  // Delivery (freight + "Deliver To") or "Pick up from our store" (no freight;
  // the PDF prints the pickup address and hours instead of a delivery address).
  const [fulfilment, setFulfilment] = useState<Fulfilment>('delivery');
  const [notes, setNotes] = useState('');
  const [hasGenerated, setHasGenerated] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [lastGeneratedInvoice, setLastGeneratedInvoice] = useState<SupplierInvoiceData | null>(null);

  // Invoice builder collapsible
  const [builderOpen, setBuilderOpen] = useState(false);

  // Phone/tablet product browser drawer (desktop shows it as a sidebar)
  const [productsOpen, setProductsOpen] = useState(false);

  // Refresh trigger for tracking table after invoice is created
  const [trackingRefresh, setTrackingRefresh] = useState(0);

  // ── Feature 1: Manual Date ──
  // undefined = use today automatically; string = supplier-entered date
  const [manualDate, setManualDate] = useState<string | undefined>(undefined);

  // ── Feature 2: Quote Mode ──
  const [isQuoteMode, setIsQuoteMode] = useState(false);
  const [quoteValidFor, setQuoteValidFor] = useState<QuoteValidityTerm>('30 Days');
  const [manualExpiryDate, setManualExpiryDate] = useState<string | undefined>(undefined);
  const [lastGeneratedQuote, setLastGeneratedQuote] = useState<QuoteData | null>(null);

  // ── Feature 3: "Reply with Quote" prefill from a supplier email link (?rfq=...) ──
  const [sourceRef, setSourceRef] = useState<string | undefined>(undefined);
  const [rfqApplied, setRfqApplied] = useState(false); // guard against re-applying on every render

  // Resolve the active date (manual override or today)
  const getActiveDate = (): string => {
    if (manualDate) return manualDate;
    return new Date().toISOString().split('T')[0];
  };

  // Handle adding product from sidebar
  const handleAddProduct = (product: any) => {
    const productPrice = product.price || 0;
    const productId = product.id || product.slug || `temp-${Date.now()}`;
    const productName = product.name || product.title || 'Unnamed Product';

    const newItem: InvoiceLineItem = {
      id: productId,
      name: productName,
      description: '',
      quantity: 1,
      unitPrice: productPrice,
      subtotal: productPrice
    };

    const existingIndex = items.findIndex(item => item.id === productId);

    if (existingIndex >= 0) {
      // New objects, never edit the existing line in place: the last generated
      // invoice/quote holds the same line objects, and editing them in place
      // changed the emailed PDF's lines without changing its totals.
      const prev = items[existingIndex];
      const quantity = prev.quantity + 1;
      const updated = items.map((item, i) =>
        i === existingIndex ? { ...item, quantity, subtotal: quantity * item.unitPrice } : item
      );
      setItems(updated);
      showToast(`Quantity increased to ${quantity}`);
    } else {
      setItems([...items, newItem]);
      showToast(`${productName} added to ${isQuoteMode ? 'quote' : 'invoice'}`);
    }
  };

  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Apply a "Reply with Quote" prefill link (?rfq=<base64url JSON>), if present.
  // Gated on router.isReady (Next 12 pages router does not populate router.query
  // reliably before this) and on rfqApplied so it only ever runs once. Every
  // existing entry point into this page (no query string, or the checkout
  // activation code) is completely unaffected.
  useEffect(() => {
    if (!router.isReady || rfqApplied) return;
    const raw = router.query.rfq;
    if (typeof raw !== 'string') { setRfqApplied(true); return; } // nothing to do, mark done so this never re-runs

    try {
      const base64 = raw.replace(/-/g, '+').replace(/_/g, '/');
      const json = decodeURIComponent(
        atob(base64)
          .split('')
          .map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'))
          .join('')
      );
      const prefill = JSON.parse(json);
      if (prefill && prefill.v === 1) {
        setIsQuoteMode(true);
        setBuilderOpen(true);
        setCustomer({
          name: prefill.name || '',
          company: prefill.company || '',
          email: prefill.email || '',
          phone: prefill.phone || '',
          address: prefill.address || '',
          suburb: prefill.suburb || '',
          state: prefill.state || '',
          postcode: prefill.postcode || '',
        });
        setItems([{
          id: `rfq-${prefill.ref || Date.now()}`,
          name: prefill.itemName || 'Custom Item',
          description: prefill.itemDescription || '',
          quantity: prefill.quantity || 1,
          unitPrice: 0,
          subtotal: 0,
        }]);
        setSourceRef(prefill.ref || undefined);
        showToast(`Pre-filled from quote request ${prefill.ref || ''}`);
      }
    } catch (err) {
      console.warn('Invalid rfq prefill link, ignoring:', err);
      // Deliberately silent to the user beyond this — an invalid/tampered link
      // must degrade to "just open the normal, empty Invoice Builder", never
      // an error page or a blocked page.
    }
    setRfqApplied(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router.isReady, router.query.rfq, rfqApplied]);

  // Load cart items on mount
  useEffect(() => {
    const cartData = localStorage.getItem('shopping-cart');
    if (cartData) {
      try {
        const cartObject = JSON.parse(cartData);
        const cartItems: IItemCart[] = cartObject.items || [];
        const { pwaItems, websiteItems, trac360Items, function360Items, tube360Items } = separateCartItems(cartItems);

        const invoiceItems: InvoiceLineItem[] = [];

        websiteItems.forEach(item => {
          invoiceItems.push({
            id: item.id,
            name: item.name,
            quantity: item.quantity,
            unitPrice: item.price || 0,
            subtotal: (item.price || 0) * item.quantity
          });
        });

        pwaItems.forEach(item => {
          invoiceItems.push({
            id: item.id,
            name: 'HOSE360 Custom Assembly',
            quantity: item.quantity,
            unitPrice: item.totalPrice || 0,
            subtotal: item.totalPrice || 0
          });
        });

        trac360Items.forEach(item => {
          invoiceItems.push({
            id: item.id,
            name: item.name || 'TRAC360 Custom Configuration',
            quantity: item.quantity,
            unitPrice: item.totalPrice || 0,
            subtotal: item.totalPrice || 0
          });
        });

        function360Items.forEach(item => {
          invoiceItems.push({
            id: item.id,
            name: 'FUNCTION360 Custom Kit',
            quantity: item.quantity,
            unitPrice: item.totalPrice || 0,
            subtotal: item.totalPrice || 0
          });
        });

        tube360Items.forEach(item => {
          invoiceItems.push({
            id: item.id,
            name: 'TUBE360 Custom Tube',
            quantity: item.quantity,
            unitPrice: item.totalPrice || 0,
            subtotal: item.totalPrice || 0
          });
        });

        if (invoiceItems.length > 0) {
          setItems(invoiceItems);
        }
      } catch (error) {
        console.error('Error loading cart:', error);
      }
    }
  }, []);

  // Custom item typed in by staff: saved only with this invoice/quote (the
  // tracker stores totals, not lines), never added to the product catalogue.
  const handleAddCustomItem = (item: InvoiceLineItem) => {
    setItems(prev => [...prev, item]);
    showToast(`${item.name} added to ${isQuoteMode ? 'quote' : 'invoice'}`);
  };

  // Freight actually charged: always 0 for pickup.
  const effectiveShipping = fulfilment === 'pickup' ? 0 : (shippingCharge <= 0 ? 0 : shippingCharge);

  // Snapshot of the lines for a generated document, so later edits in the
  // builder can never leak into it.
  const snapshotItems = () => items.map(item => ({ ...item }));

  const calculateTotals = () => {
    const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0);
    const discountAmount = subtotal * (discount / 100);
    const subtotalAfterDiscount = subtotal - discountAmount;
    const charge = effectiveShipping;
    const gst = (subtotalAfterDiscount + charge) * INVOICE_CONFIG.gstRate;
    const total = subtotalAfterDiscount + charge + gst;
    return { subtotal, discountAmount, gst, total };
  };

  const totals = calculateTotals();

  const canGenerate =
    customer.name.trim() !== '' &&
    customer.email.trim() !== '' &&
    customer.phone.trim() !== '' &&
    customer.address.trim() !== '' &&
    customer.suburb.trim() !== '' &&
    customer.state.trim() !== '' &&
    customer.postcode.trim() !== '' &&
    (fulfilment === 'pickup' || shippingCharge >= 0) &&
    items.length > 0;

  // Re-generating after a correction keeps the same invoice/quote number, so the
  // tracker updates its one row instead of gaining a second one (that is how
  // INV-1796201128989 and INV-1796201436911 became two rows for one order).
  // A different customer email, or "Generate another", gets a new number.
  const reuseDocNumber = (prevNumber?: string, prevEmail?: string) => {
    if (!prevNumber) return undefined;
    const same = (prevEmail || '').trim().toLowerCase() === customer.email.trim().toLowerCase();
    return same ? prevNumber : undefined;
  };

  // ── Invoice generation ──
  const handleGenerate = () => {
    if (!canGenerate) return;

    const activeDate = getActiveDate();

    if (isQuoteMode) {
      const quoteNumber = reuseDocNumber(lastGeneratedQuote?.quoteNumber, lastGeneratedQuote?.customer.email) || `QUO-${Date.now()}`;
      const expiryDate = manualExpiryDate || calculateExpiryDate(activeDate, quoteValidFor);

      const quoteData: QuoteData = {
        quoteNumber,
        quoteDate: activeDate,
        expiryDate,
        manualExpiryDate,
        sourceRef,
        customer,
        shippingAddress: fulfilment === 'pickup' ? null : shippingAddress,
        poNumber: poNumber.trim() || 'N/A',
        quoteValidFor,
        discount,
        notes,
        items: snapshotItems(),
        subtotal: totals.subtotal,
        discountAmount: totals.discountAmount,
        shippingCharge: effectiveShipping,
        gst: totals.gst,
        total: totals.total,
        fulfilment
      };

      try {
        const pdf = generateQuotePDF(quoteData);
        localStorage.setItem('last-quote', JSON.stringify(quoteData));
        pdf.save(`${quoteNumber}.pdf`);
        setHasGenerated(true);
        setLastGeneratedQuote(quoteData);
        alert('Quotation generated successfully! PDF downloaded.');
      } catch (error) {
        console.error('Error generating quote:', error);
        alert('Error generating quotation. Please try again.');
      }
    } else {
      const invoiceNumber = reuseDocNumber(lastGeneratedInvoice?.invoiceNumber, lastGeneratedInvoice?.customer.email) || `INV-${Date.now()}`;
      const dueDate = calculateDueDate(activeDate, paymentTerms);

      const invoiceData: SupplierInvoiceData = {
        invoiceNumber,
        invoiceDate: activeDate,
        dueDate,
        customer,
        shippingAddress: fulfilment === 'pickup' ? null : shippingAddress,
        poNumber: poNumber.trim() || 'N/A',
        paymentTerms,
        discount,
        notes,
        items: snapshotItems(),
        subtotal: totals.subtotal,
        discountAmount: totals.discountAmount,
        shippingCharge: effectiveShipping,
        gst: totals.gst,
        total: totals.total,
        fulfilment
      };

      try {
        const pdf = generateInvoicePDF(invoiceData);
        localStorage.setItem('last-invoice', JSON.stringify(invoiceData));
        pdf.save(`${invoiceNumber}.pdf`);
        setHasGenerated(true);
        setLastGeneratedInvoice(invoiceData);
        setTrackingRefresh(n => n + 1);
        alert('Invoice generated successfully! PDF downloaded.');
      } catch (error) {
        console.error('Error generating invoice:', error);
        alert('Error generating invoice. Please try again.');
      }
    }
  };

  const handleGenerateAnother = () => {
    setCustomer({ name: '', company: '', email: '', phone: '', address: '', suburb: '', state: '', postcode: '' });
    setShippingAddress(null);
    setPONumber('');
    setDiscount(0);
    setShippingCharge(-1);
    setFulfilment('delivery');
    setNotes('');
    setHasGenerated(false);
    setLastGeneratedInvoice(null);
    setLastGeneratedQuote(null);
    setManualDate(undefined);
    setManualExpiryDate(undefined);
    setSourceRef(undefined);
  };

  const handleSyncToTracker = async () => {
    if (!lastGeneratedInvoice) return;
    try {
      const res = await fetch('/api/invoices/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invoiceData: lastGeneratedInvoice })
      });
      const result = await res.json();
      if (res.ok && result.success) {
        alert(result.updated
          ? 'ℹ️ This invoice was already in the tracker. Its row has been updated with the latest details (no second row added).'
          : result.alreadyExists
            ? 'ℹ️ This invoice is already in the tracker and marked paid, so it was left as it is.'
            : '✅ Invoice synced to tracker successfully.');
        setTrackingRefresh(n => n + 1);
      } else {
        alert('⚠️ Failed to sync invoice to tracker. Please try again.');
      }
    } catch {
      alert('⚠️ Failed to sync invoice to tracker. Please try again.');
    }
  };

  const handleSyncQuoteToTracker = async () => {
    if (!lastGeneratedQuote) return;
    try {
      const res = await fetch('/api/quotes/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quoteData: lastGeneratedQuote })
      });
      const result = await res.json();
      if (res.ok && result.success) {
        alert('✅ Quote synced to tracker successfully.');
      } else {
        alert('⚠️ Failed to sync quote to tracker. Please try again.');
      }
    } catch {
      alert('⚠️ Failed to sync quote to tracker. Please try again.');
    }
  };

  // ── Feature 4: Pre-fill from Customer Directory ──
  const handleSelectForInvoice = (directoryCustomer: Partial<InvoiceCustomer>) => {
    setCustomer(prev => ({
      ...prev,
      ...directoryCustomer
    }));
    // Open the builder if it's collapsed
    setBuilderOpen(true);
    showToast('Customer details pre-filled from directory');
  };

  // Preview data — used by InvoicePreview (invoice mode only; quote mode uses same structure)
  const activeDate = getActiveDate();
  const previewData: SupplierInvoiceData = {
    invoiceNumber: isQuoteMode ? `QUO-${Date.now()}` : `INV-${Date.now()}`,
    invoiceDate: activeDate,
    dueDate: isQuoteMode
      ? (manualExpiryDate || calculateExpiryDate(activeDate, quoteValidFor))
      : calculateDueDate(activeDate, paymentTerms),
    customer,
    shippingAddress: fulfilment === 'pickup' ? null : shippingAddress,
    poNumber: poNumber.trim() || 'N/A',
    paymentTerms,
    discount,
    notes,
    items,
    subtotal: totals.subtotal,
    discountAmount: totals.discountAmount,
    shippingCharge: effectiveShipping,
    gst: totals.gst,
    total: totals.total,
    fulfilment
  };

  // Header label changes based on mode
  const builderTitle = isQuoteMode ? 'Create New Quotation' : 'Create New Invoice';
  const builderSubtitle = isQuoteMode
    ? 'Quotation mode · customer details and line items'
    : 'Customer details and line items';

  const quoteToggle = (
    <label
      className={`flex items-center gap-2 cursor-pointer rounded-full border px-3 py-1.5 text-xs sm:text-sm font-semibold transition-colors ${
        isQuoteMode
          ? 'border-primary bg-primary text-zinc-900'
          : 'border-zinc-300 bg-white text-zinc-700 hover:border-zinc-400'
      }`}
      title="Switch between Invoice and Quotation mode"
    >
      <input
        type="checkbox"
        checked={isQuoteMode}
        onChange={e => {
          setIsQuoteMode(e.target.checked);
          setHasGenerated(false);
          setLastGeneratedInvoice(null);
          setLastGeneratedQuote(null);
        }}
        className="w-4 h-4 rounded border-zinc-400 text-zinc-900 focus:ring-zinc-900 cursor-pointer"
      />
      <span className="whitespace-nowrap">Quotation</span>
    </label>
  );

  return (
    <>
      <Head>
        <title>Invoice Builder - FluidPower Group</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>

      <div className="min-h-screen bg-zinc-50">
        {/* Toast */}
        {toastMessage && (
          <div className="fixed top-4 inset-x-4 sm:inset-x-auto sm:right-4 z-[1001] animate-fade-in" role="status">
            <div className="bg-zinc-900 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-3 ring-1 ring-primary/40">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-zinc-900">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                </svg>
              </span>
              <span className="font-medium text-sm">{toastMessage}</span>
            </div>
          </div>
        )}

        {/* Split layout on desktop; single column on tablet/phone */}
        <div className="lg:flex min-h-screen">

          {/* LEFT SIDEBAR: Product Browser (desktop only; phones use the drawer below) */}
          <aside className="hidden lg:block lg:w-[34%] xl:w-[30%] shrink-0 border-r border-zinc-200 bg-white lg:sticky lg:top-0 lg:h-screen overflow-y-auto">
            <div className="p-6">
              <ProductSearchWidget onAddProduct={handleAddProduct} />
            </div>
          </aside>

          {/* MAIN */}
          <main className="flex-1 min-w-0">
            <div className="py-4 px-3 sm:py-8 sm:px-6">
              <div className="max-w-5xl mx-auto space-y-4 sm:space-y-6">

                {/* Page header */}
                <header className="relative overflow-hidden rounded-2xl bg-zinc-900 px-5 py-6 sm:px-8 sm:py-8 shadow-sm">
                  <span className="absolute inset-x-0 top-0 h-1.5 bg-primary" aria-hidden="true" />
                  <span
                    className="pointer-events-none absolute -right-10 -bottom-16 h-48 w-48 rounded-full bg-primary/10"
                    aria-hidden="true"
                  />
                  <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.25em] text-primary">FluidPower Group · Staff</p>
                  <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-white">Supplier Invoice Builder</h1>
                  <p className="mt-1 text-sm text-zinc-300">Create, track and email tax invoices and quotations for customers.</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setBuilderOpen(true)}
                      className="glass-btn glass-btn-gold rounded-full px-5 py-2 text-sm font-semibold"
                    >
                      + New {isQuoteMode ? 'quotation' : 'invoice'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setProductsOpen(true)}
                      className="glass-btn glass-btn-dark lg:hidden rounded-full px-5 py-2 text-sm font-semibold"
                    >
                      Browse products
                    </button>
                  </div>
                </header>

                {/* ── 1. Invoice Tracking Table ── */}
                {SHEET_ID && (
                  <InvoiceTrackingTable
                    sheetId={SHEET_ID}
                    refreshTrigger={trackingRefresh}
                  />
                )}

                {/* ── 2. Invoice / Quote Builder ── */}
                <SectionCard
                  icon={isQuoteMode ? 'quote' : 'document'}
                  title={builderTitle}
                  subtitle={builderSubtitle}
                  open={builderOpen}
                  onToggle={() => setBuilderOpen(o => !o)}
                  actions={quoteToggle}
                  tone={isQuoteMode ? 'dark' : 'light'}
                >
                  <div className="bg-zinc-50/60 p-3 sm:p-5 space-y-4 sm:space-y-6">
                    {/* Phones/tablets: products are in a drawer, so offer it here too */}
                    <button
                      type="button"
                      onClick={() => setProductsOpen(true)}
                      className="lg:hidden w-full flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-primary bg-amber-50 hover:bg-amber-100 px-4 py-3 text-sm font-semibold text-zinc-900 transition-colors"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                      </svg>
                      Add products from catalogue
                    </button>

                    <CustomerDetailsForm
                      customer={customer}
                      shippingAddress={shippingAddress}
                      poNumber={poNumber}
                      paymentTerms={paymentTerms}
                      discount={discount}
                      shippingCharge={shippingCharge}
                      fulfilment={fulfilment}
                      onFulfilmentChange={setFulfilment}
                      notes={notes}
                      onCustomerChange={setCustomer}
                      onShippingAddressChange={setShippingAddress}
                      onPONumberChange={setPONumber}
                      onPaymentTermsChange={setPaymentTerms}
                      onDiscountChange={setDiscount}
                      onShippingChargeChange={setShippingCharge}
                      onNotesChange={setNotes}
                      isQuoteMode={isQuoteMode}
                      manualDate={manualDate}
                      onManualDateChange={setManualDate}
                      quoteValidFor={quoteValidFor}
                      onQuoteValidForChange={setQuoteValidFor}
                      manualExpiryDate={manualExpiryDate}
                      onManualExpiryDateChange={setManualExpiryDate}
                    />

                    <InvoiceItemsEditor
                      items={items}
                      onItemsChange={setItems}
                      onAddCustomItem={handleAddCustomItem}
                    />

                    <InvoicePreview invoiceData={previewData} isQuoteMode={isQuoteMode} />

                    {isQuoteMode ? (
                      <QuoteControls
                        onGenerate={handleGenerate}
                        onGenerateAnother={handleGenerateAnother}
                        canGenerate={canGenerate}
                        hasGenerated={hasGenerated}
                        customerEmail={customer.email}
                        lastGeneratedQuote={lastGeneratedQuote}
                        onSyncToTracker={handleSyncQuoteToTracker}
                      />
                    ) : (
                      <InvoiceControls
                        onGenerate={handleGenerate}
                        onGenerateAnother={handleGenerateAnother}
                        canGenerate={canGenerate}
                        hasGenerated={hasGenerated}
                        customerEmail={customer.email}
                        lastGeneratedInvoice={lastGeneratedInvoice}
                        onSyncToTracker={handleSyncToTracker}
                      />
                    )}

                    {hasGenerated && (
                      <div className="rounded-2xl border border-primary bg-amber-50 p-5 sm:p-6 text-center">
                        <span className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-zinc-900 text-primary">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                          </svg>
                        </span>
                        <h3 className="text-lg sm:text-xl font-bold text-zinc-900 mb-1">
                          {isQuoteMode ? 'Quotation generated' : 'Invoice generated'}
                        </h3>
                        <p className="text-sm text-zinc-700">
                          The PDF has been downloaded. You can now email it to your customer.
                        </p>
                      </div>
                    )}
                  </div>
                </SectionCard>

                {/* ── 3. Customer Directory ── */}
                <CustomerDirectory onSelectForInvoice={handleSelectForInvoice} />

              </div>
            </div>
          </main>
        </div>

        {/* Phone/tablet: floating "Products" button (left side; the chat button sits on the right) */}
        <button
          type="button"
          onClick={() => setProductsOpen(true)}
          className="glass-btn glass-btn-ink lg:hidden fixed left-4 bottom-[60px] z-[998] flex items-center gap-2 rounded-full px-4 py-3 text-sm font-semibold"
          aria-label="Browse products"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
          </svg>
          Products
          {items.length > 0 && (
            <span className="rounded-full bg-primary px-1.5 text-xs text-zinc-900">{items.length}</span>
          )}
        </button>

        {/* Phone/tablet: product browser drawer */}
        {productsOpen && (
          <div className="lg:hidden fixed inset-0 z-[1000]" role="dialog" aria-modal="true" aria-label="Product browser">
            <div className="absolute inset-0 bg-black/50" onClick={() => setProductsOpen(false)} />
            <div className="absolute inset-x-0 bottom-0 flex h-[85vh] flex-col rounded-t-2xl bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
                <div>
                  <p className="font-bold text-zinc-900">Add products</p>
                  <p className="text-xs text-zinc-500">
                    {items.length} item{items.length !== 1 ? 's' : ''} on this {isQuoteMode ? 'quote' : 'invoice'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setProductsOpen(false)}
                  className="glass-btn glass-btn-ink rounded-full px-4 py-2 text-sm font-semibold"
                >
                  Done
                </button>
              </div>
              <div className="flex-1 overflow-y-auto overscroll-contain p-4">
                <ProductSearchWidget onAddProduct={handleAddProduct} />
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

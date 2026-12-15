// lib/invoice/invoice-types.ts

export interface InvoiceCustomer {
  name: string;
  company: string;
  email: string;
  phone: string;
  address: string;
  suburb: string;
  state: string;
  postcode: string;
}

export interface InvoiceShippingAddress {
  company: string;
  address: string;
  suburb: string;
  state: string;
  postcode: string;
  phone: string;
}

export interface InvoiceLineItem {
  id: string;
  name: string;
  description?: string; // Optional product description
  quantity: number;
  unitPrice: number;
  subtotal: number;
  // Custom items ("Add custom item" in the Invoice Builder): typed in by staff,
  // saved only with that invoice/quote, never added to the product catalogue.
  // GST applies to them like every other line.
  isCustom?: boolean;
  partNumber?: string; // optional, printed as "Part No: ..." on the PDF
}

// Delivery (default; freight + "Deliver To" address) or "Pick up from our
// store" (no freight; the PDF prints the pickup address and hours).
export type Fulfilment = 'delivery' | 'pickup';

export interface SupplierInvoiceData {
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  customer: InvoiceCustomer;
  shippingAddress?: InvoiceShippingAddress | null; // Optional separate shipping
  poNumber: string;
  paymentTerms: string;
  discount: number;
  notes: string;
  items: InvoiceLineItem[];
  subtotal: number;
  discountAmount: number;
  shippingCharge: number;
  gst: number;
  total: number;
  fulfilment?: Fulfilment; // missing = delivery (every invoice made before pickup existed)
}

export type PaymentTerm = 'EOM 30' | 'Net 15' | 'Net 30' | 'Net 60' | 'Cash' | 'Custom';

export const PAYMENT_TERMS: PaymentTerm[] = ['EOM 30', 'Net 15', 'Net 30', 'Net 60', 'Cash', 'Custom'];
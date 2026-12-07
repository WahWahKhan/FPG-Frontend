// pages/api/quotes/get-customers.ts
// Same merged customer list as /api/invoices/get-customers (one record per
// email from both the Invoices and Quotations tabs), so quote mode autofills
// exactly like invoice mode. Kept as its own route for existing callers.

export { default } from '../invoices/get-customers';

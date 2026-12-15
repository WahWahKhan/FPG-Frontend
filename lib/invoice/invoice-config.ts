// lib/invoice/invoice-config.ts

export const COMPANY_INFO = {
  name: 'FluidPower Group Pty Ltd',
  address: {
    street: '44a Murrell Street',
    suburb: 'Wangaratta',
    state: 'Victoria',
    postcode: '3677',
    country: 'Australia'
  },
  abn: '29 644 885 932',
  website: 'www.fluidpowergroup.com.au',
  email: 'info@fluidpowergroup.com.au',
  phone: '03 4720 3323',
  bankDetails: {
    accountName: 'FluidPower Group Pty Ltd',
    bsb: '063 531',
    accountNumber: '1059 0324'
  },
  defaultPaymentTerms: 'EOM 30',
  defaultDueDays: 30,
  // "Pick up from our store" (website checkout + Invoice Builder). The single
  // source for the pickup address/hours shown in checkout, order emails, the
  // ready-for-pickup email and the PDFs. Keep in step with the hours on
  // pages/_app.tsx, hydraulic-hoses-wangaratta.tsx and Contact/ItemsContact.tsx.
  pickup: {
    hours: [
      { days: 'Monday to Friday', time: '8:00am to 5:00pm' },
      { days: 'Saturday and Sunday', time: '9:00am to 5:00pm' },
    ],
    instructions:
      'Please wait for our "ready for pickup" email before you come in, and bring your order number or confirmation email.',
  },
};

export const INVOICE_CONFIG = {
  gstRate: 0.1, // 10%
  targetFileSize: { min: 30, max: 50 }, // KB
};

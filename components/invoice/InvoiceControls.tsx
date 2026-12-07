// components/invoice/InvoiceControls.tsx

import React, { useState } from 'react';
import { useRouter } from 'next/router';
import { API_BASE_URL } from '../../lib/checkout/checkout-config';
import DocumentActions from './DocumentActions';

interface InvoiceControlsProps {
  onGenerate: () => void;
  onGenerateAnother: () => void;
  canGenerate: boolean;
  hasGenerated: boolean;
  customerEmail: string;
  lastGeneratedInvoice?: any;
  onSyncToTracker: () => Promise<void>;
}

export default function InvoiceControls({ 
  onGenerate, 
  onGenerateAnother, 
  canGenerate,
  hasGenerated,
  customerEmail,
  lastGeneratedInvoice,
  onSyncToTracker
}: InvoiceControlsProps) {
  const router = useRouter();
  const [isEmailSending, setIsEmailSending] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  // Email validation
  const isValidEmail = (email: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  };

  const canEmail = hasGenerated && isValidEmail(customerEmail) && lastGeneratedInvoice;

  const handleSyncClick = async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    try {
      await onSyncToTracker();
    } finally {
      setIsSyncing(false);
    }
  };

  const handleEmailClick = () => {
    if (!canEmail) {
      alert('Please ensure a valid email address is provided in customer details.');
      return;
    }
    setShowConfirmModal(true);
  };

  const handleConfirmEmail = async () => {
    setShowConfirmModal(false);
    setIsEmailSending(true);

    try {
      // Get the PDF from jsPDF
      const { generateInvoicePDF } = await import('../../lib/invoice');
      const pdf = generateInvoicePDF(lastGeneratedInvoice);
      
      // Convert PDF to base64
      const pdfBlob = pdf.output('blob');
      const reader = new FileReader();
      
      reader.onloadend = async () => {
        const base64data = reader.result as string;
        
        // ============================================================================
        // EXTRACT CUSTOM ORDER PDFs FROM LOCALSTORAGE CART
        // ============================================================================
        const customOrderPdfs: any[] = [];
        
        try {
          const cartData = localStorage.getItem('shopping-cart');
          if (cartData) {
            const cartObject = JSON.parse(cartData);
            const cartItems = cartObject.items || [];
            
            // Extract PDFs from PWA orders (Hose360)
            const pwaOrders = cartItems.filter((item: any) => item.type === 'pwa_order' && item.pdfDataUrl);
            pwaOrders.forEach((order: any) => {
              customOrderPdfs.push({
                type: 'pwa_order',
                name: `HOSE360-${order.cartId || 'order'}.pdf`,
                pdfDataUrl: order.pdfDataUrl,
                cartId: order.cartId
              });
            });
            
            // Extract PDFs from Trac360 orders
            const trac360Orders = cartItems.filter((item: any) => item.type === 'trac360_order' && item.pdfDataUrl);
            trac360Orders.forEach((order: any) => {
              customOrderPdfs.push({
                type: 'trac360_order',
                name: `TRAC360-${order.cartId || 'order'}.pdf`,
                pdfDataUrl: order.pdfDataUrl,
                cartId: order.cartId
              });
            });
            
            // Extract PDFs from Function360 orders
            const function360Orders = cartItems.filter((item: any) => item.type === 'function360_order' && item.pdfDataUrl);
            function360Orders.forEach((order: any) => {
              customOrderPdfs.push({
                type: 'function360_order',
                name: `FUNCTION360-${order.cartId || 'order'}.pdf`,
                pdfDataUrl: order.pdfDataUrl,
                cartId: order.cartId
              });
            });
            
            // Extract PDFs from Tube360 orders
            const tube360Orders = cartItems.filter((item: any) => item.type === 'tube360_order' && item.pdfDataUrl);
            tube360Orders.forEach((order: any) => {
              customOrderPdfs.push({
                type: 'tube360_order',
                name: `TUBE360-${order.cartId || 'order'}.pdf`,
                pdfDataUrl: order.pdfDataUrl,
                cartId: order.cartId
              });
            });

            if (customOrderPdfs.length > 0) {
              console.log(`🔎 Found ${customOrderPdfs.length} custom order PDF(s) to attach`);
            }
          }
        } catch (error) {
          console.warn('Could not extract custom order PDFs from cart:', error);
          // Continue anyway - invoice email can still be sent without them
        }
        
        // Prepare email payload
        const emailPayload = {
          type: 'invoice',
          invoiceData: lastGeneratedInvoice,
          pdfData: base64data,
          customerEmail: customerEmail,
          customOrderPdfs: customOrderPdfs.length > 0 ? customOrderPdfs : undefined
        };

        const response = await fetch(`${API_BASE_URL}/api/send-cart-email`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(emailPayload)
        });

        const result = await response.json();

        if (response.ok && result.success) {
          // Write invoice to Google Sheets tracking
          try {
            const sheetResponse = await fetch('/api/invoices/create', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ invoiceData: lastGeneratedInvoice })
            });
            const sheetResult = await sheetResponse.json();
            if (!sheetResponse.ok || !sheetResult.success) {
              alert('⚠️ Invoice emailed successfully, but failed to save to the tracking sheet. Please add this invoice manually.');
            }
          } catch {
            alert('⚠️ Invoice emailed successfully, but failed to save to the tracking sheet. Please add this invoice manually.');
          }
          // Redirect to success page
          router.push('/email-success?type=invoice');
        } else {
          throw new Error(result.error || 'Failed to send invoice email');
        }
      };
      
      reader.readAsDataURL(pdfBlob);
      
    } catch (error: any) {
      console.error('Invoice email error:', error);
      alert(`Failed to send invoice email: ${error.message}`);
      setIsEmailSending(false);
    }
  };

  return (
    <DocumentActions
      kind="Invoice"
      trackerName="Invoice Tracker"
      hasGenerated={hasGenerated}
      canGenerate={canGenerate}
      canEmail={!!canEmail}
      canSync={!!lastGeneratedInvoice}
      isSyncing={isSyncing}
      isEmailSending={isEmailSending}
      emailValid={isValidEmail(customerEmail)}
      customerEmail={customerEmail}
      showConfirmModal={showConfirmModal}
      onGenerate={onGenerate}
      onGenerateAnother={onGenerateAnother}
      onSync={handleSyncClick}
      onEmail={handleEmailClick}
      onConfirmEmail={handleConfirmEmail}
      onCancelEmail={() => setShowConfirmModal(false)}
    />
  );
}

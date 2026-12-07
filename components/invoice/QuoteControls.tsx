// components/invoice/QuoteControls.tsx

import React, { useState } from 'react';
import { useRouter } from 'next/router';
import { API_BASE_URL } from '../../lib/checkout/checkout-config';
import DocumentActions from './DocumentActions';

interface QuoteControlsProps {
  onGenerate: () => void;
  onGenerateAnother: () => void;
  canGenerate: boolean;
  hasGenerated: boolean;
  customerEmail: string;
  lastGeneratedQuote?: any;
  onSyncToTracker: () => Promise<void>;
}

export default function QuoteControls({
  onGenerate,
  onGenerateAnother,
  canGenerate,
  hasGenerated,
  customerEmail,
  lastGeneratedQuote,
  onSyncToTracker
}: QuoteControlsProps) {
  const router = useRouter();
  const [isEmailSending, setIsEmailSending] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const canEmail = hasGenerated && isValidEmail(customerEmail) && lastGeneratedQuote;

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
      const { generateQuotePDF } = await import('../../lib/invoice');
      const pdf = generateQuotePDF(lastGeneratedQuote);

      const pdfBlob = pdf.output('blob');
      const reader = new FileReader();

      reader.onloadend = async () => {
        const base64data = reader.result as string;

        const emailPayload = {
          type: 'quote',
          quoteData: lastGeneratedQuote,
          pdfData: base64data,
          customerEmail: customerEmail,
        };

        const response = await fetch(`${API_BASE_URL}/api/send-cart-email`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(emailPayload)
        });

        const result = await response.json();

        if (response.ok && result.success) {
          // Write quote to Google Sheets tracking
          try {
            const sheetResponse = await fetch('/api/quotes/create', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ quoteData: lastGeneratedQuote })
            });
            const sheetResult = await sheetResponse.json();
            if (!sheetResponse.ok || !sheetResult.success) {
              alert('⚠️ Quote emailed successfully, but failed to save to the tracking sheet. Please add it manually.');
            }
          } catch {
            alert('⚠️ Quote emailed successfully, but failed to save to the tracking sheet. Please add it manually.');
          }
          router.push('/email-success?type=quote');
        } else {
          throw new Error(result.error || 'Failed to send quote email');
        }
      };

      reader.readAsDataURL(pdfBlob);

    } catch (error: any) {
      console.error('Quote email error:', error);
      alert(`Failed to send quote email: ${error.message}`);
      setIsEmailSending(false);
    }
  };

  return (
    <DocumentActions
      kind="Quote"
      trackerName="Quote Tracker"
      hasGenerated={hasGenerated}
      canGenerate={canGenerate}
      canEmail={!!canEmail}
      canSync={!!lastGeneratedQuote}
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

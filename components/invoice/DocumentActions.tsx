// components/invoice/DocumentActions.tsx
//
// Generate / sync / email buttons and the email confirm dialog, shared by
// InvoiceControls and QuoteControls so both use the same brand styling.
// Behaviour (handlers, enabled rules) stays in those two components.

import React from 'react';

interface DocumentActionsProps {
  kind: 'Invoice' | 'Quote';
  trackerName: string;              // "Invoice Tracker" / "Quote Tracker"
  hasGenerated: boolean;
  canGenerate: boolean;
  canEmail: boolean;
  canSync: boolean;
  isSyncing: boolean;
  isEmailSending: boolean;
  emailValid: boolean;
  customerEmail: string;
  showConfirmModal: boolean;
  onGenerate: () => void;
  onGenerateAnother: () => void;
  onSync: () => void;
  onEmail: () => void;
  onConfirmEmail: () => void;
  onCancelEmail: () => void;
}

// Site glass buttons (styles/glass-buttons.css): they also handle hover and disabled.
const btn = 'glass-btn inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-sm sm:text-base font-bold';
const goldBtn = `${btn} glass-btn-gold`;
const inkBtn = `${btn} glass-btn-ink`;
const outlineBtn = btn;

function Icon({ d }: { d: string }) {
  return (
    <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={d} />
    </svg>
  );
}

const ICON = {
  pdf: 'M12 10v6m0 0l-3-3m3 3l3-3M6 20h12a2 2 0 002-2V8.414a1 1 0 00-.293-.707l-4.414-4.414A1 1 0 0014.586 3H6a2 2 0 00-2 2v13a2 2 0 002 2z',
  plus: 'M12 4v16m8-8H4',
  sync: 'M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15',
  mail: 'M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z',
};

export default function DocumentActions(p: DocumentActionsProps) {
  const noun = p.kind.toLowerCase();
  return (
    <>
      <div className="bg-white rounded-2xl shadow-sm ring-1 ring-zinc-200 p-4 sm:p-6">
        {!p.hasGenerated ? (
          <div className="flex justify-center">
            <button onClick={p.onGenerate} disabled={!p.canGenerate} className={`${goldBtn} w-full sm:w-auto sm:min-w-[260px]`}>
              <Icon d={ICON.pdf} />
              Generate {p.kind} PDF
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button onClick={p.onEmail} disabled={!p.canEmail || p.isEmailSending} className={`${goldBtn} sm:order-3`}>
              <Icon d={ICON.mail} />
              {p.isEmailSending ? 'Sending...' : `Email ${p.kind} to Customer`}
            </button>
            <button onClick={p.onSync} disabled={!p.canSync || p.isSyncing} className={`${inkBtn} sm:order-2`}>
              <Icon d={ICON.sync} />
              {p.isSyncing ? 'Syncing...' : `Sync to ${p.trackerName}`}
            </button>
            <button onClick={p.onGenerateAnother} className={`${outlineBtn} sm:order-1`}>
              <Icon d={ICON.plus} />
              Generate Another {p.kind}
            </button>
          </div>
        )}

        {!p.canGenerate && !p.hasGenerated && (
          <p className="text-center text-sm text-red-600 mt-3">
            Please fill in all required customer details to generate the {noun}
          </p>
        )}

        {p.hasGenerated && !p.emailValid && (
          <p className="text-center text-sm text-amber-700 mt-3">
            Please provide a valid email address to enable {noun} emailing
          </p>
        )}
      </div>

      {p.showConfirmModal && (
        <div className="fixed inset-0 z-[1000] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4" role="dialog" aria-modal="true">
          <div className="w-full sm:max-w-md overflow-hidden rounded-t-2xl sm:rounded-2xl bg-white shadow-xl">
            <div className="h-1.5 bg-primary" />
            <div className="p-6">
              <h3 className="text-xl font-bold text-zinc-900 mb-4">Confirm {p.kind} Delivery</h3>
              <p className="text-zinc-700 mb-1">Send {p.kind === 'Quote' ? 'quotation' : 'invoice'} to:</p>
              <p className="mb-4 break-all text-lg font-semibold text-zinc-900">{p.customerEmail}</p>
              <p className="text-sm text-zinc-600 mb-6">A copy will also be sent to your business email for record keeping.</p>
              <div className="flex flex-col-reverse sm:flex-row gap-3">
                <button
                  onClick={p.onCancelEmail}
                  className="flex-1 px-4 py-2.5 border border-zinc-300 rounded-full text-zinc-700 hover:bg-zinc-50 transition-colors font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={p.onConfirmEmail}
                  className="flex-1 px-4 py-2.5 bg-zinc-900 text-primary rounded-full hover:bg-zinc-800 transition-colors font-semibold"
                >
                  Send {p.kind}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

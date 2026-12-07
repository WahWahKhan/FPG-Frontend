// components/invoice/InvoiceTrackingTable.tsx

import { useState, useEffect, useMemo, useCallback, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import SectionCard from './SectionCard';

export interface InvoiceRecord {
  invoiceNumber: string;
  customerName: string;
  customerEmail: string;
  invoiceDate: string;
  dueDate: string;
  totalAmount: number;
  paymentStatus: 'Paid' | 'Unpaid' | 'Pending';
  paymentDate: string;
  poNumber: string;
  paymentTerms: string;
  emailSent: string;
  remindersSent: number;
  lastModified: string;
  notes: string;
  /** Every sheet invoice number this row stands for (itself plus merged duplicates). */
  allNumbers: string[];
}

interface InvoiceTrackingTableProps {
  sheetId: string;
  onSendReminder?: (invoiceNumber: string) => void;
  refreshTrigger?: number; // Increment this to force refresh
}

type FilterType = 'All' | 'Unpaid' | 'Overdue';

// Paid invoices are not listed: once marked paid an invoice drops off the
// tracker at the next sync (it stays in the Google Sheet). Invoices marked
// paid during this visit stay on screen, greyed, until then.
const DAY_MS = 1000 * 60 * 60 * 24;
const NOTICE_MS = 7000;

const InvoiceTrackingTable = ({
  sheetId,
  refreshTrigger
}: InvoiceTrackingTableProps) => {
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [archivedCount, setArchivedCount] = useState(0);
  const [duplicateCount, setDuplicateCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterType>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedInvoices, setSelectedInvoices] = useState<Set<string>>(new Set());
  const [isOpen, setIsOpen] = useState(true);   // open by default
  const [jumpInput, setJumpInput] = useState('');
  const [marking, setMarking] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  // Auto-dismiss the notice
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(t);
  }, [notice]);

  const ITEMS_PER_PAGE = 10;

  const fetchInvoices = useCallback(async () => {
    try {
      const csvUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv`;
      const response = await fetch(csvUrl);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const csvText = await response.text();
      const lines = csvText.split('\n').filter(line => line.trim());

      if (lines.length < 2) {
        setInvoices([]);
        setArchivedCount(0);
        setDuplicateCount(0);
        setLoading(false);
        return;
      }

      const parsedInvoices: InvoiceRecord[] = [];

      // Parse CSV (skip header row)
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i];
        if (!line.trim()) continue;

        // Better CSV parsing to handle commas in content
        const values: string[] = [];
        let current = '';
        let inQuotes = false;

        for (let j = 0; j < line.length; j++) {
          const char = line[j];
          if (char === '"') {
            inQuotes = !inQuotes;
          } else if (char === ',' && !inQuotes) {
            values.push(current.trim());
            current = '';
          } else {
            current += char;
          }
        }
        values.push(current.trim());

        // Skip if no invoice number
        if (!values[0] || values[0].trim() === '') {
          continue;
        }

        if (values.length >= 13) {
          const invoice: InvoiceRecord = {
            invoiceNumber: values[0].trim(),
            customerName: values[1],
            customerEmail: values[2],
            invoiceDate: values[3],
            dueDate: values[4],
            totalAmount: parseFloat(values[5]) || 0,
            paymentStatus: normaliseStatus(values[6]),
            paymentDate: values[7] || '',
            poNumber: values[8] || '',
            paymentTerms: values[9] || '',
            emailSent: values[10] || '',
            remindersSent: parseInt(values[11]) || 0,
            lastModified: values[12] || '',
            notes: values[13] || '',
            allNumbers: [values[0].trim()]
          };

          parsedInvoices.push(invoice);
        }
      }

      // One row per invoice. Two kinds of duplicate are merged:
      //  1. the same invoice number twice (it used to be written once by "Sync
      //     to Invoice Tracker" and again by "Email Invoice"), and
      //  2. the same order re-issued under a new number after a correction -
      //     same email, PO number, total and invoice date (e.g. the 02/12/2026
      //     Burder order saved as both "Burder Materials Handling" and "John Law").
      // The newest row's details are shown; it is Paid if any copy is Paid, and
      // "Mark as Paid" updates every copy so the sheet stays consistent.
      const merged = new Map<string, InvoiceRecord>();
      let dupes = 0;
      parsedInvoices.forEach(inv => {
        const key = orderKey(inv);
        const existing = merged.get(key);
        if (!existing) {
          merged.set(key, inv);
          return;
        }
        dupes++;
        const numbers = Array.from(new Set([...existing.allNumbers, ...inv.allNumbers]));
        const paid = existing.paymentStatus === 'Paid' || inv.paymentStatus === 'Paid';
        merged.set(key, {
          ...inv,
          paymentStatus: paid ? 'Paid' : inv.paymentStatus,
          paymentDate: inv.paymentDate || existing.paymentDate,
          allNumbers: numbers,
        });
      });
      const unique = Array.from(merged.values());

      // Paid invoices are not listed (see top of file)
      const visible = unique.filter(inv => inv.paymentStatus !== 'Paid');

      // Sort by newest first
      visible.sort((a, b) => {
        const dateA = new Date(parseAuDate(a.invoiceDate));
        const dateB = new Date(parseAuDate(b.invoiceDate));
        return dateB.getTime() - dateA.getTime();
      });

      setInvoices(visible);
      setArchivedCount(unique.length - visible.length);
      setDuplicateCount(dupes);
      setLoading(false);
      setError(null);

    } catch (err: any) {
      console.error('Error fetching invoices:', err);
      setError(`Unable to load invoices. ${err.message}`);
      setLoading(false);
    }
  }, [sheetId]);

  // Fetch on mount and when sheetId or refreshTrigger changes
  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices, refreshTrigger]);

  // Calculate days overdue
  const calculateDaysOverdue = (dueDate: string): number => {
    const due = new Date(parseAuDate(dueDate));
    const today = new Date();
    const diffTime = today.getTime() - due.getTime();
    const diffDays = Math.ceil(diffTime / DAY_MS);
    return diffDays > 0 ? diffDays : 0;
  };

  // Filter and search logic
  const filteredInvoices = useMemo(() => {
    let result = [...invoices];

    if (filter === 'Unpaid') {
      result = result.filter(inv => inv.paymentStatus === 'Unpaid');
    } else if (filter === 'Overdue') {
      result = result.filter(inv =>
        inv.paymentStatus === 'Unpaid' && calculateDaysOverdue(inv.dueDate) > 0
      );
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(inv =>
        inv.allNumbers.some(n => n.toLowerCase().includes(query)) ||
        inv.customerName.toLowerCase().includes(query) ||
        inv.customerEmail.toLowerCase().includes(query)
      );
    }

    return result;
  }, [invoices, filter, searchQuery]);

  // Pagination
  const totalPages = Math.ceil(filteredInvoices.length / ITEMS_PER_PAGE);
  const paginatedInvoices = filteredInvoices.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [filter, searchQuery]);

  // Count by status (and outstanding amount for the summary strip)
  const counts = useMemo(() => {
    const all = invoices.length;
    const unpaidList = invoices.filter(inv => inv.paymentStatus === 'Unpaid');
    const overdueList = unpaidList.filter(inv => calculateDaysOverdue(inv.dueDate) > 0);
    const outstanding = unpaidList.reduce((s, inv) => s + inv.totalAmount, 0);
    const overdueAmount = overdueList.reduce((s, inv) => s + inv.totalAmount, 0);
    return { all, unpaid: unpaidList.length, overdue: overdueList.length, outstanding, overdueAmount };
  }, [invoices]);

  // Selection handlers
  const toggleSelect = (invoiceNumber: string) => {
    const newSelected = new Set(selectedInvoices);
    if (newSelected.has(invoiceNumber)) {
      newSelected.delete(invoiceNumber);
    } else {
      newSelected.add(invoiceNumber);
    }
    setSelectedInvoices(newSelected);
  };

  const toggleSelectAll = () => {
    if (selectedInvoices.size === paginatedInvoices.length) {
      setSelectedInvoices(new Set());
    } else {
      setSelectedInvoices(new Set(paginatedInvoices.filter(inv => inv.paymentStatus !== 'Paid').map(inv => inv.invoiceNumber)));
    }
  };

  const selectableOnPage = paginatedInvoices.filter(inv => inv.paymentStatus !== 'Paid');

  // Marks the selected invoices (and any merged duplicate rows) Paid in the
  // Google Sheet. They stay on screen as "Paid" until the next sync, when the
  // tracker drops them; the sheet keeps them.
  const handleBulkMarkAsPaid = async () => {
    if (selectedInvoices.size === 0 || marking) return;
    const chosen = invoices.filter(inv => selectedInvoices.has(inv.invoiceNumber));
    const numbers = Array.from(new Set(chosen.flatMap(inv => inv.allNumbers)));
    setMarking(true);
    try {
      const res = await fetch('/api/invoices/update-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invoiceNumbers: numbers, status: 'Paid', sheetId }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || !result.success) throw new Error(result.error || `HTTP ${res.status}`);

      const today = new Date().toLocaleDateString('en-AU', { timeZone: 'Australia/Melbourne', day: '2-digit', month: '2-digit', year: 'numeric' });
      setInvoices(prev => prev.map(inv =>
        selectedInvoices.has(inv.invoiceNumber) ? { ...inv, paymentStatus: 'Paid', paymentDate: today } : inv
      ));
      setSelectedInvoices(new Set());
      const n = chosen.length;
      setNotice({
        tone: 'ok',
        text: `${n} invoice${n !== 1 ? 's' : ''} marked as paid. ${n !== 1 ? 'They' : 'It'} won't show on the tracker after its next sync (the Google Sheet keeps ${n !== 1 ? 'them' : 'it'}).`,
      });
    } catch (err: any) {
      setNotice({ tone: 'error', text: `Couldn't mark as paid: ${err.message || 'please try again'}. Nothing was changed.` });
    } finally {
      setMarking(false);
    }
  };

  // Keyboard shortcut: Ctrl/Cmd+F focuses the search box while the tracker is open
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        const el = document.getElementById('invoice-search');
        if (!el) return;
        e.preventDefault();
        el.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const subtitle = loading
    ? 'Loading invoices...'
    : error
      ? 'Error loading invoices'
      : `${filteredInvoices.length} invoice${filteredInvoices.length !== 1 ? 's' : ''} shown`;

  const refreshButton = (
    <button
      type="button"
      onClick={() => fetchInvoices()}
      title="Refresh invoice tracker"
      className="glass-btn flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium"
    >
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
      </svg>
      <span className="hidden sm:inline">Refresh</span>
    </button>
  );

  return (
    <SectionCard
      icon="chart"
      title="Invoice Tracking"
      subtitle={subtitle}
      open={isOpen}
      onToggle={() => setIsOpen(o => !o)}
      actions={refreshButton}
    >
      {loading && (
        <div className="p-8 flex items-center justify-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary"></div>
          <span className="ml-3 text-zinc-600">Loading invoices...</span>
        </div>
      )}

      {!loading && error && (
        <div className="m-4 rounded-xl border border-red-200 bg-red-50 p-5">
          <h3 className="text-red-800 font-semibold">Error loading invoices</h3>
          <p className="text-red-700 text-sm mt-1">{error}</p>
          <button
            onClick={fetchInvoices}
            className="glass-btn glass-btn-ink mt-3 text-sm px-4 py-2 rounded-full"
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && (
        <>
          {/* Summary strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-zinc-200">
            <SummaryTile label="Open invoices" value={String(counts.unpaid)} />
            <SummaryTile label="Outstanding" value={formatMoney(counts.outstanding)} accent />
            <SummaryTile label="Overdue" value={String(counts.overdue)} tone={counts.overdue > 0 ? 'danger' : undefined} />
            <SummaryTile label="Overdue amount" value={formatMoney(counts.overdueAmount)} tone={counts.overdue > 0 ? 'danger' : undefined} />
          </div>

          {/* Filters & Search */}
          <div className="border-y border-zinc-200 bg-zinc-50 px-4 py-3 sm:px-6 sm:py-4">
            <div className="flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
              <div className="-mx-2 -my-3 flex gap-2 overflow-x-auto px-2 py-3">
                <FilterButton label="All" count={counts.all} active={filter === 'All'} onClick={() => setFilter('All')} />
                <FilterButton label="Unpaid" count={counts.unpaid} active={filter === 'Unpaid'} onClick={() => setFilter('Unpaid')} tone="amber" />
                <FilterButton label="Overdue" count={counts.overdue} active={filter === 'Overdue'} onClick={() => setFilter('Overdue')} tone="red" />
                {(filter !== 'All' || searchQuery) && (
                  <button
                    onClick={() => { setFilter('All'); setSearchQuery(''); }}
                    className="btn-plain shrink-0 px-2 py-1.5 text-sm text-zinc-600 hover:text-zinc-900 underline"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="relative w-full lg:w-80">
                <input
                  id="invoice-search"
                  type="search"
                  placeholder="Search invoice #, customer or email"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 text-sm border border-zinc-300 rounded-lg bg-white focus:ring-2 focus:ring-primary focus:border-transparent"
                />
                <svg className="absolute left-3 top-2.5 w-5 h-5 text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
            </div>

            {/* Bulk Actions */}
            {selectedInvoices.size > 0 && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3"
              >
                <span className="text-zinc-900 font-semibold text-sm">
                  {selectedInvoices.size} invoice{selectedInvoices.size !== 1 ? 's' : ''} selected
                </span>
                <button
                  onClick={handleBulkMarkAsPaid}
                  disabled={marking}
                  className="glass-btn glass-btn-ink px-4 py-2 rounded-full text-sm font-semibold disabled:cursor-wait"
                >
                  {marking ? 'Marking…' : 'Mark as Paid'}
                </button>
                <button
                  onClick={() => setSelectedInvoices(new Set())}
                  className="btn-plain px-1 py-1 text-zinc-600 hover:text-zinc-900 text-sm underline"
                >
                  Clear selection
                </button>
              </motion.div>
            )}

            {notice && (
              <motion.div
                role="status"
                aria-live="polite"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                className={`mt-3 flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${
                  notice.tone === 'ok'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-red-200 bg-red-50 text-red-800'
                }`}
              >
                <span aria-hidden="true" className="font-bold">{notice.tone === 'ok' ? '✓' : '!'}</span>
                <span className="flex-1">{notice.text}</span>
                <button onClick={() => setNotice(null)} className="btn-plain shrink-0 px-1 py-0.5 text-xs underline opacity-70 hover:opacity-100">Dismiss</button>
              </motion.div>
            )}
          </div>

          {/* Desktop / tablet: table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full">
              <thead className="bg-zinc-900 text-left">
                <tr>
                  <th className="px-4 py-3 w-10">
                    <input
                      type="checkbox"
                      aria-label="Select all on this page"
                      checked={selectedInvoices.size === selectableOnPage.length && selectableOnPage.length > 0}
                      onChange={toggleSelectAll}
                      className="rounded border-zinc-500 text-primary focus:ring-primary"
                    />
                  </th>
                  <Th>Invoice #</Th>
                  <Th>Customer</Th>
                  <Th className="hidden 2xl:table-cell">Email</Th>
                  <Th>Issued</Th>
                  <Th>Due</Th>
                  <Th className="text-right">Total</Th>
                  <Th className="text-center">Status</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {paginatedInvoices.map((invoice) => {
                  const daysOverdue = calculateDaysOverdue(invoice.dueDate);
                  const isOverdue = daysOverdue > 0 && invoice.paymentStatus === 'Unpaid';
                  const isSelected = selectedInvoices.has(invoice.invoiceNumber);

                  return (
                    <tr
                      key={invoice.invoiceNumber}
                      className={`transition ${invoice.paymentStatus === 'Paid' ? 'opacity-50' : isSelected ? 'bg-amber-50' : 'hover:bg-zinc-50'}`}
                    >
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          aria-label={`Select ${invoice.invoiceNumber}`}
                          checked={isSelected}
                          disabled={invoice.paymentStatus === 'Paid'}
                          onChange={() => toggleSelect(invoice.invoiceNumber)}
                          className="rounded border-zinc-300 text-primary focus:ring-primary"
                        />
                      </td>
                      <td className="px-4 py-3 text-sm text-left font-semibold text-zinc-900 whitespace-nowrap font-mono">
                        {invoice.invoiceNumber}
                      </td>
                      <td className="px-4 py-3 text-sm text-left text-zinc-800">
                        {invoice.customerName}
                        <span className="block 2xl:hidden text-xs text-zinc-500 truncate max-w-[14rem]">{invoice.customerEmail}</span>
                      </td>
                      <td className="hidden 2xl:table-cell px-4 py-3 text-sm text-left text-zinc-600">{invoice.customerEmail}</td>
                      <td className="px-4 py-3 text-sm text-left text-zinc-600 whitespace-nowrap">{invoice.invoiceDate}</td>
                      <td className="px-4 py-3 text-sm text-left text-zinc-600 whitespace-nowrap">
                        {invoice.dueDate}
                        <DueHint status={invoice.paymentStatus} isOverdue={isOverdue} daysOverdue={daysOverdue} />
                      </td>
                      <td className="px-4 py-3 text-sm text-right font-semibold text-zinc-900 whitespace-nowrap">
                        {formatMoney(invoice.totalAmount)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <StatusBadge status={invoice.paymentStatus} paymentDate={invoice.paymentDate} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile: cards */}
          <ul className="md:hidden divide-y divide-zinc-100">
            {paginatedInvoices.map((invoice) => {
              const daysOverdue = calculateDaysOverdue(invoice.dueDate);
              const isOverdue = daysOverdue > 0 && invoice.paymentStatus === 'Unpaid';
              const isSelected = selectedInvoices.has(invoice.invoiceNumber);
              return (
                <li key={invoice.invoiceNumber} className={`px-4 py-3 ${invoice.paymentStatus === 'Paid' ? 'opacity-50' : isSelected ? 'bg-amber-50' : ''}`}>
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      aria-label={`Select ${invoice.invoiceNumber}`}
                      checked={isSelected}
                      disabled={invoice.paymentStatus === 'Paid'}
                      onChange={() => toggleSelect(invoice.invoiceNumber)}
                      className="mt-1 h-5 w-5 rounded border-zinc-300 text-primary focus:ring-primary"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-zinc-900 truncate">{invoice.customerName || '—'}</p>
                          <p className="text-xs font-mono text-zinc-500 truncate">{invoice.invoiceNumber}</p>
                        </div>
                        <p className="text-base font-bold text-zinc-900 whitespace-nowrap">{formatMoney(invoice.totalAmount)}</p>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-600">
                        <span>Issued {invoice.invoiceDate}</span>
                        <span>Due {invoice.dueDate}</span>
                        <StatusBadge status={invoice.paymentStatus} paymentDate={invoice.paymentDate} inline />
                      </div>
                      <DueHint status={invoice.paymentStatus} isOverdue={isOverdue} daysOverdue={daysOverdue} />
                      {invoice.customerEmail && (
                        <p className="mt-1 text-xs text-zinc-500 truncate">{invoice.customerEmail}</p>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {filteredInvoices.length === 0 && (
            <div className="text-center py-12 text-zinc-500">
              <svg className="mx-auto h-12 w-12 text-zinc-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p className="mt-2 text-sm">No invoices match these filters.</p>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="border-t border-zinc-200 bg-zinc-50 px-4 py-3 sm:px-6 flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm text-zinc-600">
                Page <span className="font-semibold text-zinc-900">{currentPage}</span> of{' '}
                <span className="font-semibold text-zinc-900">{totalPages}</span>
              </span>

              <div className="flex items-center gap-1.5">
                <PageButton onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}>← Prev</PageButton>
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  const start = Math.max(1, Math.min(currentPage - 2, totalPages - 4));
                  return start + i;
                }).map(p => (
                  <PageButton key={p} onClick={() => setCurrentPage(p)} active={p === currentPage} className="hidden sm:inline-flex">
                    {p}
                  </PageButton>
                ))}
                <PageButton onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}>Next →</PageButton>
              </div>

              <form
                onSubmit={e => {
                  e.preventDefault();
                  const n = parseInt(jumpInput);
                  if (!isNaN(n) && n >= 1 && n <= totalPages) {
                    setCurrentPage(n);
                    setJumpInput('');
                  }
                }}
                className="hidden sm:flex items-center gap-1.5"
              >
                <label className="text-xs text-zinc-500 whitespace-nowrap">Go to page</label>
                <input
                  type="number"
                  min={1}
                  max={totalPages}
                  value={jumpInput}
                  onChange={e => setJumpInput(e.target.value)}
                  placeholder={String(totalPages)}
                  className="w-16 px-2 py-1.5 text-xs text-center border border-zinc-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                />
                <button type="submit" className="glass-btn glass-btn-gold px-4 py-1.5 text-xs font-semibold rounded-full">
                  Go
                </button>
              </form>
            </div>
          )}

          {(archivedCount > 0 || duplicateCount > 0) && (
            <p className="border-t border-zinc-200 px-4 py-2.5 sm:px-6 text-xs text-zinc-500">
              {archivedCount > 0 && (
                <>{archivedCount} paid invoice{archivedCount !== 1 ? 's' : ''} hidden (still kept in the Google Sheet). </>
              )}
              {duplicateCount > 0 && (
                <>{duplicateCount} duplicate sheet row{duplicateCount !== 1 ? 's' : ''} merged into one.</>
              )}
            </p>
          )}
        </>
      )}
    </SectionCard>
  );
};

// ── Helper components ──

const Th = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <th className={`px-4 py-3 text-xs font-semibold uppercase tracking-wider text-zinc-100 ${/text-(right|center)/.test(className) ? "" : "text-left"} ${className}`}>{children}</th>
);

const SummaryTile = ({ label, value, accent, tone }: { label: string; value: string; accent?: boolean; tone?: 'danger' }) => (
  <div className={`px-4 py-3 sm:px-6 ${accent ? 'bg-amber-50' : 'bg-white'}`}>
    <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{label}</p>
    <p className={`mt-0.5 text-lg sm:text-xl font-bold ${tone === 'danger' ? 'text-red-600' : 'text-zinc-900'}`}>{value}</p>
  </div>
);

const FilterButton = ({
  label, count, active, onClick, tone = 'ink',
}: {
  label: string; count: number; active: boolean; onClick: () => void; tone?: 'ink' | 'amber' | 'green' | 'red';
}) => {
  // Selected: gold glass (red glass for "Overdue"). Hover is the site's yellow glass.
  const activeClass = tone === 'red' ? 'glass-btn-red' : 'glass-btn-gold';
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`glass-btn ${active ? activeClass : ''} shrink-0 inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-semibold`}
    >
      {label}
      <span className={`rounded-full px-1.5 text-xs ${active ? 'bg-black/15' : 'bg-black/10'}`}>{count}</span>
    </button>
  );
};

const PageButton = ({
  children, onClick, disabled, active, className = '',
}: {
  children: ReactNode; onClick: () => void; disabled?: boolean; active?: boolean; className?: string;
}) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className={`glass-btn ${active ? 'glass-btn-gold' : ''} inline-flex px-3 py-1.5 text-xs font-medium rounded-full ${className}`}
  >
    {children}
  </button>
);

const DueHint = ({ status, isOverdue, daysOverdue }: { status: string; isOverdue: boolean; daysOverdue: number }) => {
  if (isOverdue) {
    return (
      <div className="mt-1">
        <span className={`inline-block px-2 py-0.5 text-xs font-semibold rounded ${
          daysOverdue > 7 ? 'bg-red-100 text-red-800' : 'bg-orange-100 text-orange-800'
        }`}>
          {daysOverdue} day{daysOverdue !== 1 ? 's' : ''} overdue
        </span>
      </div>
    );
  }
  if (status === 'Unpaid') {
    return (
      <div className="mt-1">
        <span className="inline-block px-2 py-0.5 text-xs font-medium rounded bg-zinc-100 text-zinc-600">Not yet due</span>
      </div>
    );
  }
  return null;
};

const StatusBadge = ({ status, paymentDate, inline }: { status: string; paymentDate: string; inline?: boolean }) => {
  const styles = {
    Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Unpaid: 'bg-amber-50 text-amber-800 border-amber-300',
    Pending: 'bg-zinc-100 text-zinc-700 border-zinc-300'
  };

  return (
    <span className={inline ? 'inline-flex items-center gap-1' : 'inline-flex flex-col items-center'}>
      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${styles[status as keyof typeof styles] || styles.Pending}`}>
        {status === 'Paid' ? '✓ ' : ''}{status}
      </span>
      {paymentDate && status === 'Paid' && !inline && (
        <span className="text-xs text-zinc-500 mt-1">{paymentDate.split(',')[0]}</span>
      )}
    </span>
  );
};

// The sheet is also edited by hand, so the status column holds "paid", "Paid ",
// "PAID" etc. Without this, hand-marked invoices never counted as paid and were
// never archived.
function normaliseStatus(raw: string | undefined): InvoiceRecord['paymentStatus'] {
  const v = (raw || '').trim().toLowerCase();
  if (v === 'paid') return 'Paid';
  if (v === 'pending') return 'Pending';
  return 'Unpaid';
}

// Same invoice number, or the same order re-issued under a new number
// (same email + real PO number + total + invoice date).
function orderKey(inv: InvoiceRecord): string {
  const po = inv.poNumber.trim().toLowerCase();
  const email = inv.customerEmail.trim().toLowerCase();
  if (email && po && po !== 'n/a') {
    return `order|${email}|${po}|${inv.totalAmount.toFixed(2)}|${inv.invoiceDate.trim()}`;
  }
  return `no|${inv.invoiceNumber}`;
}

function formatMoney(n: number): string {
  return `$${(n || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// Helper to parse AU date format (DD/MM/YYYY) to ISO
function parseAuDate(dateStr: string): string {
  const parts = (dateStr || '').split('/');
  if (parts.length === 3) {
    const [day, month, year] = parts;
    return `${year.trim().slice(0, 4)}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }
  return dateStr; // Fallback to original if not in expected format
}

export default InvoiceTrackingTable;

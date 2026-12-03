import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ChevronRight, Download, Eye, FileText, Pin } from 'lucide-react';
import {
  getCachedCustomers,
  getCachedDocuments,
  getCachedGarageProfile,
} from '../data/local/cache';
import { getGarageProfile, listCustomers, listDocuments, setDocumentPinned } from '../data/remote';
import {
  DocumentPreview,
  downloadDocumentPdf,
  generateDocumentPdfBlob,
} from '../documents';
import { formatCurrency, formatDate } from '../lib/format';
import type {
  BillingDocumentWithItems,
  Customer,
  DocumentFilter,
  GarageProfile,
} from '../types';
import { WhatsAppShareActions } from '../whatsapp';

const FILTER_TABS: { key: DocumentFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'estimate', label: 'Estimates' },
  { key: 'invoice', label: 'Invoices' },
];

function makeFallbackCustomer(customerId: string): Customer {
  return {
    id: customerId,
    name: 'Unknown Customer',
    phone: null,
    email: null,
    vehicleMake: null,
    vehicleModel: null,
    vehicleRegistration: null,
    address: null,
    createdAt: '',
    updatedAt: '',
  };
}

export function HistoryPage() {
  const [filter, setFilter] = useState<DocumentFilter>('all');
  const [documents, setDocuments] = useState<BillingDocumentWithItems[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [profile, setProfile] = useState<GarageProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedDoc, setSelectedDoc] = useState<BillingDocumentWithItems | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      // 1. Instant read from IndexedDB cache
      try {
        const [cachedDocs, cachedCusts, cachedProfile] = await Promise.all([
          getCachedDocuments('all'),
          getCachedCustomers(),
          getCachedGarageProfile(),
        ]);
        if (!cancelled) {
          if (cachedDocs.length > 0) {
            setDocuments(cachedDocs);
            setLoading(false);
          }
          if (cachedCusts.length > 0) setCustomers(cachedCusts);
          if (cachedProfile) setProfile(cachedProfile);
        }
      } catch {
        // Ignore cache error
      }

      // 2. Reconcile with Supabase
      try {
        const [remoteDocs, remoteCusts, remoteProfile] = await Promise.all([
          listDocuments('all'),
          listCustomers(),
          getGarageProfile(),
        ]);
        if (!cancelled) {
          setDocuments(remoteDocs);
          setCustomers(remoteCusts);
          setProfile(remoteProfile);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load history.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const customerMap = useMemo(() => {
    const map = new Map<string, Customer>();
    for (const c of customers) map.set(c.id, c);
    return map;
  }, [customers]);

  const filteredDocs = useMemo(() => {
    if (filter === 'all') return documents;
    return documents.filter((d) => d.type === filter);
  }, [documents, filter]);

  async function handlePreviewPdf(doc: BillingDocumentWithItems, customer: Customer) {
    setActionNotice(null);
    setPdfBusy(true);
    try {
      const blob = await generateDocumentPdfBlob(doc, customer, profile);
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Failed to preview PDF.');
    } finally {
      setPdfBusy(false);
    }
  }

  async function handleSaveToDevice(doc: BillingDocumentWithItems, customer: Customer) {
    setActionNotice(null);
    setPdfBusy(true);
    try {
      await downloadDocumentPdf(doc, customer, profile);
      setActionNotice(`Saved ${doc.documentNumber}.pdf to your device.`);
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Failed to download PDF.');
    } finally {
      setPdfBusy(false);
    }
  }

  async function handleTogglePin(doc: BillingDocumentWithItems) {
    const nextPinned = !doc.isPinned;
    setError(null);
    setActionNotice(null);
    try {
      const updated = await setDocumentPinned(doc.id, nextPinned);
      setDocuments((prev) => prev.map((d) => (d.id === doc.id ? updated : d)));
      setSelectedDoc((prev) => (prev && prev.id === doc.id ? updated : prev));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update pin status.';
      setError(msg);
      setActionNotice(msg);
    }
  }

  if (selectedDoc) {
    const customer = customerMap.get(selectedDoc.customerId) ?? makeFallbackCustomer(selectedDoc.customerId);
    return (
      <section className="space-y-4">
        <header className="flex items-center justify-between gap-3 border-b border-garage-border pb-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedDoc(null);
                setActionNotice(null);
              }}
              aria-label="Back to history"
              className="rounded-lg border border-garage-border bg-garage-surface p-2 text-garage-text hover:border-garage-accent"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-garage-text">
                {selectedDoc.documentNumber}
              </h1>
              <p className="text-xs text-garage-muted">
                {customer.name} · {formatDate(selectedDoc.issueDate)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleTogglePin(selectedDoc)}
            aria-label={selectedDoc.isPinned ? 'Unpin document' : 'Pin document'}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition ${
              selectedDoc.isPinned
                ? 'border-garage-accent bg-garage-accent/15 text-garage-accent'
                : 'border-garage-border bg-garage-surface text-garage-muted hover:border-garage-accent hover:text-garage-text'
            }`}
          >
            <Pin className={`h-3.5 w-3.5 ${selectedDoc.isPinned ? 'fill-current' : ''}`} />
            {selectedDoc.isPinned ? 'Pinned' : 'Pin'}
          </button>
        </header>

        {actionNotice && (
          <div className="rounded-lg border border-garage-border bg-garage-surface px-3 py-2 text-xs text-garage-text">
            {actionNotice}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={pdfBusy}
            onClick={() => handlePreviewPdf(selectedDoc, customer)}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-garage-border bg-garage-surface px-3 py-2.5 text-xs font-semibold text-garage-text hover:border-garage-accent disabled:opacity-50"
          >
            <Eye className="h-4 w-4" />
            Preview PDF
          </button>
          <button
            type="button"
            disabled={pdfBusy}
            onClick={() => handleSaveToDevice(selectedDoc, customer)}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-garage-accent px-3 py-2.5 text-xs font-bold text-garage-bg hover:bg-garage-accentHover disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            Save to device
          </button>
        </div>

        <WhatsAppShareActions
          doc={selectedDoc}
          customer={customer}
          profile={profile}
          onNotice={setActionNotice}
        />

        <DocumentPreview doc={selectedDoc} customer={customer} profile={profile} />
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <header className="border-b border-garage-border pb-3">
        <h1 className="text-xl font-bold tracking-tight text-garage-text">History</h1>
        <p className="text-sm text-garage-muted">
          {filteredDocs.length} {filteredDocs.length === 1 ? 'document' : 'documents'}
        </p>
      </header>

      <div
        role="tablist"
        aria-label="Filter documents"
        className="grid grid-cols-3 gap-1 rounded-xl border border-garage-border bg-garage-surface p-1"
      >
        {FILTER_TABS.map(({ key, label }) => {
          const active = filter === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(key)}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-garage-accent text-garage-bg shadow-sm'
                  : 'text-garage-muted hover:text-garage-text'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-lg border border-garage-danger/40 bg-garage-danger/10 px-3 py-2 text-xs text-garage-danger">
          {error}
        </div>
      )}

      {loading && documents.length === 0 ? (
        <div className="rounded-xl border border-garage-border bg-garage-surface p-6 text-center text-sm text-garage-muted">
          Loading history...
        </div>
      ) : filteredDocs.length === 0 ? (
        <div className="flex flex-col items-center justify-center space-y-2 rounded-xl border border-dashed border-garage-border bg-garage-surface px-6 py-10 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-garage-elevated text-garage-accent">
            <FileText className="h-6 w-6" />
          </div>
          <p className="text-sm font-semibold text-garage-text">No documents yet</p>
          <p className="text-xs text-garage-muted">
            Create an estimate or invoice from the Home tab to see it here.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-garage-border overflow-hidden rounded-xl border border-garage-border bg-garage-surface">
          {filteredDocs.map((doc) => {
            const customerName = customerMap.get(doc.customerId)?.name ?? 'Unknown Customer';
            return (
              <li key={doc.id} className="flex items-center">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDoc(doc);
                    setActionNotice(null);
                  }}
                  className="flex min-w-0 flex-1 items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-garage-elevated"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-garage-text">
                        {doc.documentNumber}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          doc.type === 'invoice'
                            ? 'bg-garage-accent/20 text-garage-accent'
                            : 'bg-garage-elevated text-garage-muted'
                        }`}
                      >
                        {doc.type}
                      </span>
                    </div>
                    <p className="truncate text-xs text-garage-muted">
                      {customerName} · {formatDate(doc.issueDate)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-garage-text">
                      {formatCurrency(doc.total)}
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-garage-muted" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleTogglePin(doc)}
                  aria-label={doc.isPinned ? `Unpin ${doc.documentNumber}` : `Pin ${doc.documentNumber}`}
                  title={doc.isPinned ? 'Unpin from Home' : 'Pin to Home'}
                  className={`mr-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition ${
                    doc.isPinned
                      ? 'border-garage-accent/50 bg-garage-accent/15 text-garage-accent'
                      : 'border-transparent text-garage-muted hover:border-garage-border hover:bg-garage-elevated hover:text-garage-text'
                  }`}
                >
                  <Pin className={`h-4 w-4 ${doc.isPinned ? 'fill-current' : ''}`} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

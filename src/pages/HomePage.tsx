import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  ClipboardList,
  Download,
  Eye,
  FileCheck2,
  Pin,
  PinOff,
  Wrench,
} from 'lucide-react';
import { DocumentCreator } from '../components';
import {
  getCachedCustomers,
  getCachedDocuments,
  getCachedGarageProfile,
} from '../data/local/cache';
import { getDocumentDraft } from '../data/local/drafts';
import { getGarageProfile, listCustomers, listDocuments, setDocumentPinned } from '../data/remote';
import {
  DocumentPreview,
  downloadDocumentPdf,
  generateDocumentPdfBlob,
} from '../documents';
import { formatCurrency, formatDate, getTimeGreeting } from '../lib/format';
import type {
  BillingDocumentWithItems,
  Customer,
  DocumentType,
  GarageProfile,
} from '../types';
import { WhatsAppShareActions } from '../whatsapp';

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

export function HomePage() {
  const [garageName, setGarageName] = useState<string>('');
  const [profile, setProfile] = useState<GarageProfile | null>(null);
  const [documents, setDocuments] = useState<BillingDocumentWithItems[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<BillingDocumentWithItems | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);

  const [activeType, setActiveType] = useState<DocumentType | null>(null);
  const [hasDraft, setHasDraft] = useState<{ estimate: boolean; invoice: boolean }>({
    estimate: false,
    invoice: false,
  });

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [cachedProfile, cachedDocs, cachedCusts] = await Promise.all([
          getCachedGarageProfile(),
          getCachedDocuments('all'),
          getCachedCustomers(),
        ]);
        if (!cancelled) {
          if (cachedProfile) {
            setProfile(cachedProfile);
            if (cachedProfile.name) setGarageName(cachedProfile.name);
          }
          if (cachedDocs.length > 0) setDocuments(cachedDocs);
          if (cachedCusts.length > 0) setCustomers(cachedCusts);
        }
      } catch {
        // Ignore cache error
      }

      try {
        const [remoteProfile, remoteDocs, remoteCusts] = await Promise.all([
          getGarageProfile(),
          listDocuments('all'),
          listCustomers(),
        ]);
        if (!cancelled) {
          if (remoteProfile) {
            setProfile(remoteProfile);
            if (remoteProfile.name) setGarageName(remoteProfile.name);
          }
          setDocuments(remoteDocs);
          setCustomers(remoteCusts);
        }
      } catch {
        // Offline fallback handled
      }

      try {
        const [estDraft, invDraft] = await Promise.all([
          getDocumentDraft('estimate'),
          getDocumentDraft('invoice'),
        ]);
        if (!cancelled) {
          setHasDraft({
            estimate: Boolean(estDraft && (estDraft.customerId || estDraft.items.some((i) => i.description.trim()))),
            invoice: Boolean(invDraft && (invDraft.customerId || invDraft.items.some((i) => i.description.trim()))),
          });
        }
      } catch {
        // Ignore draft read error
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [activeType]);

  const customerMap = useMemo(() => {
    const map = new Map<string, Customer>();
    for (const c of customers) map.set(c.id, c);
    return map;
  }, [customers]);

  const pinnedDocuments = useMemo(
    () => documents.filter((doc) => doc.isPinned),
    [documents],
  );

  async function handleUnpin(doc: BillingDocumentWithItems) {
    setActionNotice(null);
    try {
      const updated = await setDocumentPinned(doc.id, false);
      setDocuments((prev) => prev.map((d) => (d.id === doc.id ? updated : d)));
      if (selectedDoc?.id === doc.id) {
        setSelectedDoc(null);
      }
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Failed to unpin document.');
    }
  }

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

  if (activeType) {
    return <DocumentCreator type={activeType} onDone={() => setActiveType(null)} />;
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
              aria-label="Back to home"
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
            onClick={() => handleUnpin(selectedDoc)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-garage-accent bg-garage-accent/15 px-2.5 py-2 text-xs font-semibold text-garage-accent"
          >
            <PinOff className="h-3.5 w-3.5" />
            Unpin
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
    <section className="space-y-6">
      <header className="space-y-1 border-b border-garage-border pb-4">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-garage-accent/30 bg-garage-accent/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-garage-accent">
          <Wrench className="h-3 w-3" />
          created by Aman
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-garage-text">
          {getTimeGreeting()}
          {garageName ? `, ${garageName}` : ''}
        </h1>
      </header>

      <div className="grid grid-cols-1 gap-4">
        <button
          type="button"
          onClick={() => setActiveType('estimate')}
          className="group flex items-center justify-between rounded-2xl border border-garage-border bg-garage-surface p-5 text-left shadow-sm transition hover:border-garage-accent hover:bg-garage-elevated"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-garage-accent/15 text-garage-accent">
              <ClipboardList className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-garage-text">Create Estimate</h2>
                {hasDraft.estimate && (
                  <span className="rounded bg-garage-accent/20 px-1.5 py-0.5 text-[10px] font-semibold text-garage-accent">
                    Draft saved
                  </span>
                )}
              </div>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveType('invoice')}
          className="group flex items-center justify-between rounded-2xl border border-garage-accent/40 bg-garage-surface p-5 text-left shadow-sm transition hover:border-garage-accent hover:bg-garage-elevated"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-garage-accent text-garage-bg">
              <FileCheck2 className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-garage-text">Create Invoice</h2>
                {hasDraft.invoice && (
                  <span className="rounded bg-garage-accent/20 px-1.5 py-0.5 text-[10px] font-semibold text-garage-accent">
                    Draft saved
                  </span>
                )}
              </div>

            </div>
          </div>
        </button>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Pin className="h-4 w-4 text-garage-accent" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-garage-text">
              Pinned Documents
            </h2>
          </div>
          {pinnedDocuments.length > 0 && (
            <span className="rounded-full bg-garage-accent/15 px-2 py-0.5 text-xs font-semibold text-garage-accent">
              {pinnedDocuments.length}
            </span>
          )}
        </div>

        {actionNotice && (
          <div className="rounded-lg border border-garage-danger/40 bg-garage-danger/10 px-3 py-2 text-xs text-garage-danger">
            {actionNotice}
          </div>
        )}

        {pinnedDocuments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-garage-border bg-garage-surface px-4 py-6 text-center">
            <p className="text-xs font-medium text-garage-text">No pinned documents</p>
          </div>
        ) : (
          <ul className="divide-y divide-garage-border overflow-hidden rounded-xl border border-garage-border bg-garage-surface">
            {pinnedDocuments.map((doc) => {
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
                    onClick={() => handleUnpin(doc)}
                    aria-label={`Unpin ${doc.documentNumber}`}
                    title="Unpin from Home"
                    className="mr-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-garage-accent/40 bg-garage-accent/15 text-garage-accent transition hover:bg-garage-accent/25"
                  >
                    <PinOff className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

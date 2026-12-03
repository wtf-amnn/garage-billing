import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Download,
  Eye,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import { WhatsAppShareActions } from '../whatsapp';
import { getCachedCustomer, getCachedGarageProfile } from '../data/local/cache';
import { clearDocumentDraft, getDocumentDraft, saveDocumentDraft } from '../data/local/drafts';
import { createDocument, getCustomer, getGarageProfile } from '../data/remote';
import {
  DocumentPreview,
  downloadDocumentPdf,
  generateDocumentPdfBlob,
} from '../documents';
import { formatCurrency } from '../lib/format';
import type {
  BillingDocumentWithItems,
  Customer,
  DocumentItemInput,
  DocumentType,
  GarageProfile,
} from '../types';
import { CustomerPicker } from './CustomerPicker';
import { FormField, inputClassName } from './FormField';
import { SectionCard } from './SectionCard';

interface DocumentCreatorProps {
  type: DocumentType;
  onDone: () => void;
}

const EMPTY_ITEM: DocumentItemInput = {
  description: '',
  quantity: 1,
  unitPrice: 0,
};

export function DocumentCreator({ type, onDone }: DocumentCreatorProps) {
  const [customerId, setCustomerId] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [items, setItems] = useState<DocumentItemInput[]>([{ ...EMPTY_ITEM }]);
  const [tax, setTax] = useState(0);
  const [notes, setNotes] = useState('');
  const [draftLoaded, setDraftLoaded] = useState(false);

  const [profile, setProfile] = useState<GarageProfile | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [createdDoc, setCreatedDoc] = useState<BillingDocumentWithItems | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const label = type === 'invoice' ? 'Invoice' : 'Estimate';

  // Load garage profile & any saved local draft
  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const cachedProfile = await getCachedGarageProfile();
        if (!cancelled && cachedProfile) setProfile(cachedProfile);
      } catch {
        // Ignore cache error
      }

      try {
        const remoteProfile = await getGarageProfile();
        if (!cancelled && remoteProfile) setProfile(remoteProfile);
      } catch {
        // Offline fallback already handled
      }

      try {
        const draft = await getDocumentDraft(type);
        if (!cancelled && draft) {
          setCustomerId(draft.customerId);
          setIssueDate(draft.issueDate || new Date().toISOString().slice(0, 10));
          setItems(draft.items.length > 0 ? draft.items : [{ ...EMPTY_ITEM }]);
          setTax(draft.tax || 0);
          setNotes(draft.notes || '');
          if (draft.customerId) {
            const cust =
              (await getCachedCustomer(draft.customerId)) ??
              (await getCustomer(draft.customerId).catch(() => null));
            if (!cancelled && cust) setSelectedCustomer(cust);
          }
        }
      } finally {
        if (!cancelled) setDraftLoaded(true);
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, [type]);

  // Persist local draft automatically while editing
  useEffect(() => {
    if (!draftLoaded || createdDoc) return;
    const timer = setTimeout(() => {
      void saveDocumentDraft({
        type,
        customerId,
        issueDate,
        items,
        tax,
        notes,
      });
    }, 200);
    return () => clearTimeout(timer);
  }, [draftLoaded, createdDoc, type, customerId, issueDate, items, tax, notes]);

  const subtotal = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0),
        0,
      ),
    [items],
  );
  const total = useMemo(() => subtotal + (Number(tax) || 0), [subtotal, tax]);

  function updateItem(index: number, patch: Partial<DocumentItemInput>) {
    setItems((prev) => prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)));
  }

  function addItem() {
    setItems((prev) => [...prev, { ...EMPTY_ITEM }]);
  }

  function removeItem(index: number) {
    setItems((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== index) : prev));
  }

  function moveItem(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  }

  async function handleDiscardDraft() {
    await clearDocumentDraft(type);
    setCustomerId('');
    setSelectedCustomer(null);
    setIssueDate(new Date().toISOString().slice(0, 10));
    setItems([{ ...EMPTY_ITEM }]);
    setTax(0);
    setNotes('');
    setError(null);
  }

  async function handleSave() {
    setError(null);

    if (!customerId) {
      setError('Please select or add a customer.');
      return;
    }

    const validItems = items.filter((i) => i.description.trim().length > 0);
    if (validItems.length === 0) {
      setError('Add at least one line item with a description.');
      return;
    }

    setSaving(true);
    try {
      const created = await createDocument({
        type,
        customerId,
        status: 'final',
        issueDate,
        tax: Number(tax) || 0,
        notes: notes.trim() || null,
        items: validItems.map((item, idx) => ({
          description: item.description.trim(),
          quantity: Number(item.quantity) || 0,
          unitPrice: Number(item.unitPrice) || 0,
          sortOrder: idx,
        })),
      });

      await clearDocumentDraft(type);
      if (!selectedCustomer) {
        const cust = await getCustomer(customerId).catch(() => null);
        if (cust) setSelectedCustomer(cust);
      }
      setCreatedDoc(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to save ${label.toLowerCase()}.`);
    } finally {
      setSaving(false);
    }
  }

  async function handlePreviewPdf() {
    if (!createdDoc || !selectedCustomer) return;
    setActionNotice(null);
    setDownloadingPdf(true);
    try {
      const blob = await generateDocumentPdfBlob(createdDoc, selectedCustomer, profile);
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Failed to preview PDF.');
    } finally {
      setDownloadingPdf(false);
    }
  }

  async function handleSaveToDevice() {
    if (!createdDoc || !selectedCustomer) return;
    setActionNotice(null);
    setDownloadingPdf(true);
    try {
      await downloadDocumentPdf(createdDoc, selectedCustomer, profile);
      setActionNotice(`Saved ${createdDoc.documentNumber}.pdf to your device.`);
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Failed to download PDF.');
    } finally {
      setDownloadingPdf(false);
    }
  }

  // Post-creation view
  if (createdDoc && selectedCustomer) {
    return (
      <section className="space-y-4">
        <div className="flex items-center justify-between rounded-xl border border-garage-success/40 bg-garage-success/10 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 text-garage-success" />
            <div>
              <p className="text-sm font-bold text-garage-text">
                {label} {createdDoc.documentNumber} Saved
              </p>
              <p className="text-xs text-garage-muted">Ready to preview, download, or share.</p>
            </div>
          </div>
        </div>

        {actionNotice && (
          <div className="rounded-lg border border-garage-border bg-garage-surface px-3 py-2 text-xs text-garage-text">
            {actionNotice}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={downloadingPdf}
            onClick={handlePreviewPdf}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-garage-border bg-garage-surface px-3 py-2.5 text-xs font-semibold text-garage-text hover:border-garage-accent disabled:opacity-50"
          >
            <Eye className="h-4 w-4" />
            Preview PDF
          </button>
          <button
            type="button"
            disabled={downloadingPdf}
            onClick={handleSaveToDevice}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-garage-accent px-3 py-2.5 text-xs font-bold text-garage-bg hover:bg-garage-accentHover disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            Save to device
          </button>
        </div>

        <WhatsAppShareActions
          doc={createdDoc}
          customer={selectedCustomer}
          profile={profile}
          onNotice={setActionNotice}
        />

        <DocumentPreview doc={createdDoc} customer={selectedCustomer} profile={profile} />

        <button
          type="button"
          onClick={onDone}
          className="w-full rounded-xl border border-garage-border bg-garage-surface px-4 py-3 text-sm font-semibold text-garage-text hover:bg-garage-elevated"
        >
          Done — Back to Home
        </button>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <header className="flex items-center justify-between border-b border-garage-border pb-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onDone}
            aria-label="Back to Home"
            className="rounded-lg border border-garage-border bg-garage-surface p-2 text-garage-text hover:border-garage-accent"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-garage-text">New {label}</h1>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDiscardDraft}
          className="inline-flex items-center gap-1 rounded-lg border border-garage-border bg-garage-surface px-2.5 py-1.5 text-xs text-garage-muted hover:text-garage-text"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </header>

      {error && (
        <div className="rounded-lg border border-garage-danger/40 bg-garage-danger/10 px-3 py-2 text-xs text-garage-danger">
          {error}
        </div>
      )}

      <SectionCard title="1. Customer" subtitle="Pick an existing customer or add a new one">
        <CustomerPicker
          selectedCustomerId={customerId}
          onSelect={(cust) => {
            setCustomerId(cust.id);
            setSelectedCustomer(cust);
            setError(null);
          }}
        />
      </SectionCard>

      <SectionCard title="2. Date & Line Items">
        <FormField label="Issue Date" htmlFor="doc-date">
          <input
            id="doc-date"
            type="date"
            value={issueDate}
            onChange={(e) => setIssueDate(e.target.value)}
            className={inputClassName}
          />
        </FormField>

        <div className="space-y-3">
          {items.map((item, idx) => {
            const lineTotal = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
            return (
              <div
                key={idx}
                className="space-y-2 rounded-lg border border-garage-border bg-garage-bg/60 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-garage-muted">Item #{idx + 1}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveItem(idx, -1)}
                      aria-label="Move item up"
                      className="rounded p-1 text-garage-muted hover:text-garage-text disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === items.length - 1}
                      onClick={() => moveItem(idx, 1)}
                      aria-label="Move item down"
                      className="rounded p-1 text-garage-muted hover:text-garage-text disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeItem(idx)}
                        aria-label="Remove item"
                        className="rounded p-1 text-garage-muted hover:text-garage-danger"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <input
                  type="text"
                  value={item.description}
                  onChange={(e) => updateItem(idx, { description: e.target.value })}
                  placeholder="Work / part description (e.g. Engine oil & filter)"
                  className={inputClassName}
                />

                <div className="grid grid-cols-3 gap-2">
                  <FormField label="Qty">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={item.quantity}
                      onChange={(e) => updateItem(idx, { quantity: Number(e.target.value) })}
                      className={inputClassName}
                    />
                  </FormField>
                  <FormField label="Rate (₹)">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={item.unitPrice}
                      onChange={(e) => updateItem(idx, { unitPrice: Number(e.target.value) })}
                      className={inputClassName}
                    />
                  </FormField>
                  <FormField label="Amount">
                    <div className="flex h-[38px] items-center rounded-lg border border-garage-border bg-garage-surface px-2.5 text-xs font-semibold text-garage-text">
                      {formatCurrency(lineTotal)}
                    </div>
                  </FormField>
                </div>
              </div>
            );
          })}

          <button
            type="button"
            onClick={addItem}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-garage-border py-2.5 text-xs font-semibold text-garage-accent hover:border-garage-accent hover:bg-garage-accent/5"
          >
            <Plus className="h-4 w-4" />
            Add Line Item
          </button>
        </div>
      </SectionCard>

      <SectionCard title="3. Totals & Notes">
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Tax (₹, Optional)" htmlFor="doc-tax">
            <input
              id="doc-tax"
              type="number"
              min="0"
              step="any"
              value={tax}
              onChange={(e) => setTax(Number(e.target.value))}
              className={inputClassName}
            />
          </FormField>
          <div className="flex flex-col justify-end rounded-lg border border-garage-border bg-garage-elevated px-3 py-2">
            <span className="text-[11px] text-garage-muted">Subtotal: {formatCurrency(subtotal)}</span>
            <span className="text-sm font-bold text-garage-accent">
              Total: {formatCurrency(total)}
            </span>
          </div>
        </div>

        <FormField label="Notes / Terms (Optional)" htmlFor="doc-notes">
          <textarea
            id="doc-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Estimate valid for 15 days. Parts warranty as per OEM."
            className={inputClassName}
          />
        </FormField>
      </SectionCard>

      <button
        type="button"
        disabled={saving}
        onClick={handleSave}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-garage-accent px-4 py-3.5 text-sm font-bold text-garage-bg shadow transition hover:bg-garage-accentHover disabled:opacity-60"
      >
        <Save className="h-4 w-4" />
        {saving ? `Saving ${label}...` : `Save & Generate ${label}`}
      </button>
    </section>
  );
}

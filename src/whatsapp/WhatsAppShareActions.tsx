import { useState } from 'react';
import { MessageCircle, Search } from 'lucide-react';
import type { BillingDocumentWithItems, Customer, GarageProfile } from '../types';
import { shareDocumentOnWhatsApp, type WhatsAppShareMode } from './shareWhatsApp';

interface WhatsAppShareActionsProps {
  doc: BillingDocumentWithItems;
  customer: Customer;
  profile: GarageProfile | null;
  onNotice?: (message: string) => void;
}

export function WhatsAppShareActions({
  doc,
  customer,
  profile,
  onNotice,
}: WhatsAppShareActionsProps) {
  const [busyMode, setBusyMode] = useState<WhatsAppShareMode | null>(null);

  async function handleShare(mode: WhatsAppShareMode) {
    setBusyMode(mode);
    try {
      const result = await shareDocumentOnWhatsApp({ doc, customer, profile, mode });
      onNotice?.(result.notice);
    } catch (err) {
      onNotice?.(err instanceof Error ? err.message : 'Unable to open WhatsApp.');
    } finally {
      setBusyMode(null);
    }
  }

  return (
    <div className="grid grid-cols-2 gap-2.5">
      <button
        type="button"
        disabled={busyMode !== null}
        onClick={() => handleShare('customer')}
        className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25 disabled:opacity-60"
      >
        <MessageCircle className="h-4 w-4 shrink-0" />
        {busyMode === 'customer' ? 'Opening...' : 'Send to customer'}
      </button>

      <button
        type="button"
        disabled={busyMode !== null}
        onClick={() => handleShare('manual')}
        className="flex items-center justify-center gap-1.5 rounded-xl border border-garage-border bg-garage-surface px-3 py-2.5 text-xs font-semibold text-garage-text transition hover:border-emerald-500/40 hover:text-emerald-300 disabled:opacity-60"
      >
        <Search className="h-4 w-4 shrink-0" />
        {busyMode === 'manual' ? 'Opening...' : 'Send manually'}
      </button>
    </div>
  );
}

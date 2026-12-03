import { getDocumentPdfFile } from '../documents';
import { formatCurrency, formatDate } from '../lib/format';
import type { BillingDocumentWithItems, Customer, GarageProfile } from '../types';

export type WhatsAppShareMode = 'customer' | 'manual';

export interface WhatsAppShareResult {
  method: 'direct-chat' | 'web-share' | 'manual-link' | 'cancelled';
  notice: string;
}

/**
 * Normalizes a stored phone number for wa.me/<digits>.
 * Strips non-digits and leading 00; prefixes 91 for 10-digit Indian numbers.
 */
export function normalizeWhatsAppPhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.length === 10) {
    digits = `91${digits}`;
  }
  return digits.length >= 11 ? digits : null;
}

function buildShareText(
  doc: BillingDocumentWithItems,
  customer: Customer,
  profile: GarageProfile | null,
): string {
  const typeLabel = doc.type === 'invoice' ? 'Invoice' : 'Estimate';
  const garageName = profile?.name?.trim() || 'our garage';
  return `Hello ${customer.name}, please find your ${typeLabel} (${doc.documentNumber}) dated ${formatDate(doc.issueDate)} for ${formatCurrency(doc.total)} from ${garageName}.`;
}

/**
 * Shared WhatsApp export helper used by both History and post-creation flows.
 * - `customer` mode: opens wa.me/<number> directly when phone is available;
 *   falls back seamlessly to manual/Web Share when no phone is on file.
 * - `manual` mode: uses Web Share API with PDF file when supported, otherwise opens wa.me/ picker.
 */
export async function shareDocumentOnWhatsApp(options: {
  doc: BillingDocumentWithItems;
  customer: Customer;
  profile: GarageProfile | null;
  mode: WhatsAppShareMode;
}): Promise<WhatsAppShareResult> {
  const { doc, customer, profile, mode } = options;
  const text = buildShareText(doc, customer, profile);
  const pdfFile = await getDocumentPdfFile(doc, customer, profile);
  const digits = mode === 'customer' ? normalizeWhatsAppPhone(customer.phone) : null;

  if (digits) {
    const url = `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    return {
      method: 'direct-chat',
      notice: `Opened WhatsApp chat for ${customer.phone}.`,
    };
  }

  // Fallback (no phone on file) or explicit manual mode:
  // Prefer Web Share API with the generated PDF attached if the browser supports it.
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [pdfFile] })
  ) {
    try {
      await navigator.share({
        title: doc.documentNumber,
        text,
        files: [pdfFile],
      });
      return {
        method: 'web-share',
        notice: 'Shared PDF via device share sheet.',
      };
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return {
          method: 'cancelled',
          notice: 'Share cancelled.',
        };
      }
      // Fall through to generic wa.me link if Web Share fails
    }
  }

  const fallbackUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
  window.open(fallbackUrl, '_blank', 'noopener,noreferrer');
  return {
    method: 'manual-link',
    notice: 'Opened WhatsApp to pick a contact manually.',
  };
}

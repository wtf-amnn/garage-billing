import { useEffect, useState } from 'react';
import type { BillingDocumentWithItems, Customer, GarageProfile } from '../types';
import { formatCurrency, formatDate } from '../lib/format';
import { generateUpiQrDataUrl } from './upiQr';

interface DocumentPreviewProps {
  doc: BillingDocumentWithItems;
  customer: Customer;
  profile: GarageProfile | null;
}

export function DocumentPreview({ doc, customer, profile }: DocumentPreviewProps) {
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const primaryUpi = doc.type === 'invoice' ? profile?.upiIds[0] : undefined;
  const qrAmount = profile?.includeAmountInQr ? doc.total : undefined;

  useEffect(() => {
    let cancelled = false;
    if (!primaryUpi) {
      setQrUrl(null);
      return;
    }

    void generateUpiQrDataUrl(
      primaryUpi,
      profile?.name || 'Garage',
      doc.documentNumber,
      qrAmount,
    ).then((url) => {
      if (!cancelled) setQrUrl(url);
    });

    return () => {
      cancelled = true;
    };
  }, [primaryUpi, profile?.name, doc.documentNumber, qrAmount]);

  const vehicleLine = [
    [customer.vehicleMake, customer.vehicleModel].filter(Boolean).join(' '),
    customer.vehicleRegistration,
  ]
    .filter(Boolean)
    .join(' · ');

  const hasBank = Boolean(
    profile?.bankDetails.accountNumber ||
      profile?.bankDetails.bankName ||
      profile?.bankDetails.accountName,
  );

  return (
    <article className="overflow-hidden rounded-xl border border-garage-border bg-white text-slate-900 shadow-lg">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b-4 border-amber-500 bg-slate-900 p-4 text-slate-100">
        <div className="flex items-start gap-3">
          {profile?.logoUrl && (
            <img
              src={profile.logoUrl}
              alt="Garage logo"
              className="h-12 w-12 shrink-0 rounded bg-white/10 object-contain p-1"
            />
          )}
          <div className="space-y-0.5">
            <h2 className="text-base font-bold">{profile?.name || 'Garage Billing'}</h2>
            {profile?.address && (
              <p className="whitespace-pre-line text-[11px] text-slate-300">{profile.address}</p>
            )}
            {(profile?.phone || profile?.email) && (
              <p className="text-[11px] text-slate-300">
                {[profile.phone, profile.email].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>
        </div>

        <div className="text-right">
          <span className="inline-block rounded bg-amber-500 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-slate-950">
            {doc.type}
          </span>
          <p className="mt-1 text-xs font-bold">{doc.documentNumber}</p>
          <p className="text-[11px] text-slate-300">{formatDate(doc.issueDate)}</p>
        </div>
      </div>

      <div className="space-y-4 p-4">
        {/* Customer */}
        <div className="rounded-lg bg-slate-50 p-3 text-xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Bill To</p>
          <p className="mt-0.5 text-sm font-bold text-slate-900">{customer.name}</p>
          {customer.phone && <p className="text-slate-600">{customer.phone}</p>}
          {customer.email && <p className="text-slate-600">{customer.email}</p>}
          {customer.address && <p className="text-slate-600">{customer.address}</p>}
          {vehicleLine && <p className="mt-1 font-semibold text-slate-800">Vehicle: {vehicleLine}</p>}
        </div>

        {/* Line items */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-300 bg-slate-900 text-amber-400">
                <th className="px-2 py-1.5 text-left font-semibold">Item</th>
                <th className="px-2 py-1.5 text-right font-semibold">Qty</th>
                <th className="px-2 py-1.5 text-right font-semibold">Rate</th>
                <th className="px-2 py-1.5 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {doc.items.map((item) => (
                <tr key={item.id}>
                  <td className="px-2 py-2 text-slate-800">{item.description}</td>
                  <td className="px-2 py-2 text-right text-slate-600">{item.quantity}</td>
                  <td className="px-2 py-2 text-right text-slate-600">
                    {formatCurrency(item.unitPrice)}
                  </td>
                  <td className="px-2 py-2 text-right font-medium text-slate-900">
                    {formatCurrency(item.lineTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="flex justify-end">
          <div className="w-52 space-y-1 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>{formatCurrency(doc.subtotal)}</span>
            </div>
            {doc.tax > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Tax</span>
                <span>{formatCurrency(doc.tax)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-300 pt-1.5 text-sm font-bold text-slate-900">
              <span>Total</span>
              <span>{formatCurrency(doc.total)}</span>
            </div>
          </div>
        </div>

        {/* Notes */}
        {doc.notes && (
          <div className="border-t border-slate-200 pt-3 text-xs">
            <p className="font-semibold uppercase tracking-wider text-slate-500">Notes</p>
            <p className="mt-1 whitespace-pre-line text-slate-700">{doc.notes}</p>
          </div>
        )}

        {/* Invoice-only payment details + QR */}
        {doc.type === 'invoice' && (hasBank || profile?.upiIds.length || profile?.paymentNotes) && (
          <div className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
            <div className="space-y-1 text-slate-700">
              <p className="font-bold uppercase tracking-wider text-slate-900">Payment Details</p>
              {hasBank && profile && (
                <div className="space-y-0.5">
                  {profile.bankDetails.accountName && (
                    <p>Account: {profile.bankDetails.accountName}</p>
                  )}
                  {profile.bankDetails.accountNumber && (
                    <p>A/C No: {profile.bankDetails.accountNumber}</p>
                  )}
                  {(profile.bankDetails.bankName || profile.bankDetails.ifsc) && (
                    <p>
                      {[profile.bankDetails.bankName, profile.bankDetails.branch, profile.bankDetails.ifsc]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  )}
                </div>
              )}
              {profile && profile.upiIds.length > 0 && (
                <p className="font-medium text-slate-900">UPI: {profile.upiIds.join(', ')}</p>
              )}
              {profile?.paymentNotes && <p className="text-slate-600">{profile.paymentNotes}</p>}
            </div>

            {qrUrl && (
              <div className="shrink-0 text-center">
                <img
                  src={qrUrl}
                  alt="UPI Payment QR"
                  className="h-24 w-24 rounded border border-slate-200 bg-white p-1"
                />
                <p className="mt-1 text-[10px] font-medium text-slate-500">Scan to Pay</p>
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="border-t border-slate-200 pt-3 text-xs text-slate-600">
          <p className="font-semibold text-slate-900">
            {doc.type === 'invoice'
              ? 'Thank you for your business!'
              : 'Thank you for considering us!'}
          </p>
          <p className="mt-1.5">
            {doc.type === 'invoice'
              ? 'We appreciate your trust in us. Kindly ensure payment is made within 15 days of receiving this invoice.'
              : 'We appreciate your interest in our services and look forward to serving you.'}
          </p>
        </div>
      </div>
    </article>
  );
}

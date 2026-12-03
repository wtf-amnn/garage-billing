import QRCode from 'qrcode';

/**
 * Builds an NPCI-compliant UPI payment URI compatible with Google Pay, PhonePe, and Paytm.
 * Includes `am` (2-decimal INR) only when a positive amount is provided; otherwise omits it
 * so the customer can enter the amount manually.
 */
export function buildUpiUri(
  upiId: string,
  payeeName: string,
  note: string,
  amount?: number,
): string {
  const parts = [
    `pa=${encodeURIComponent(upiId.trim()).replace(/%40/g, '@')}`,
    `pn=${encodeURIComponent(payeeName.trim() || 'Garage')}`,
    `tn=${encodeURIComponent(note.trim())}`,
    'cu=INR',
  ];

  if (typeof amount === 'number' && Number.isFinite(amount) && amount > 0) {
    parts.push(`am=${amount.toFixed(2)}`);
  }

  return `upi://pay?${parts.join('&')}`;
}

/**
 * Generates a client-side PNG data URL for a UPI payment QR code.
 * Never persisted to any server.
 */
export async function generateUpiQrDataUrl(
  upiId: string,
  payeeName: string,
  note: string,
  amount?: number,
): Promise<string> {
  const uri = buildUpiUri(upiId, payeeName, note, amount);
  return QRCode.toDataURL(uri, {
    width: 180,
    margin: 1,
    color: {
      dark: '#121417',
      light: '#FFFFFF',
    },
  });
}

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { BillingDocumentWithItems, Customer, GarageProfile } from '../types';
import { formatDate } from '../lib/format';
import { generateUpiQrDataUrl } from './upiQr';

function formatPdfAmount(amount: number): string {
  return `Rs. ${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount || 0)}`;
}

async function loadImageAsPngDataUrl(url: string): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || 200;
        canvas.height = img.naturalHeight || 200;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export async function generateDocumentPdfBlob(
  doc: BillingDocumentWithItems,
  customer: Customer,
  profile: GarageProfile | null,
): Promise<Blob> {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const margin = 14;

  // Header band
  pdf.setFillColor(28, 32, 38); // #1C2026
  pdf.rect(0, 0, pageWidth, 38, 'F');
  pdf.setFillColor(245, 158, 11); // #F59E0B accent stripe
  pdf.rect(0, 38, pageWidth, 1.5, 'F');

  let leftX = margin;
  if (profile?.logoUrl) {
    const logoData = await loadImageAsPngDataUrl(profile.logoUrl);
    if (logoData) {
      pdf.addImage(logoData, 'PNG', margin, 6, 24, 24);
      leftX = margin + 28;
    }
  }

  pdf.setTextColor(243, 244, 246);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(15);
  pdf.text(profile?.name || 'Garage Billing', leftX, 14);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(200, 205, 212);
  let infoY = 19.5;
  if (profile?.address) {
    const addrLines = pdf.splitTextToSize(profile.address, 95);
    pdf.text(addrLines, leftX, infoY);
    infoY += addrLines.length * 4;
  }
  const contactLine = [profile?.phone, profile?.email].filter(Boolean).join('  |  ');
  if (contactLine) {
    pdf.text(contactLine, leftX, Math.min(infoY + 1, 34));
  }

  // Right side: Document Type + Number + Date
  const typeLabel = doc.type === 'invoice' ? 'INVOICE' : 'ESTIMATE';
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.setTextColor(245, 158, 11);
  pdf.text(typeLabel, pageWidth - margin, 14, { align: 'right' });

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.setTextColor(243, 244, 246);
  pdf.text(doc.documentNumber, pageWidth - margin, 21, { align: 'right' });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(200, 205, 212);
  pdf.text(`Date: ${formatDate(doc.issueDate)}`, pageWidth - margin, 27, { align: 'right' });

  // Customer & Vehicle block
  let cursorY = 48;
  pdf.setTextColor(100, 116, 139);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.text('BILL TO', margin, cursorY);

  cursorY += 5;
  pdf.setTextColor(17, 24, 39);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.text(customer.name, margin, cursorY);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(55, 65, 81);
  cursorY += 5;
  if (customer.phone) {
    pdf.text(`Phone: ${customer.phone}`, margin, cursorY);
    cursorY += 4.5;
  }
  if (customer.email) {
    pdf.text(`Email: ${customer.email}`, margin, cursorY);
    cursorY += 4.5;
  }
  if (customer.address) {
    const cAddr = pdf.splitTextToSize(customer.address, 100);
    pdf.text(cAddr, margin, cursorY);
    cursorY += cAddr.length * 4.5;
  }

  const vehicleParts = [customer.vehicleMake, customer.vehicleModel].filter(Boolean).join(' ');
  const vehicleLine = [vehicleParts, customer.vehicleRegistration].filter(Boolean).join(' - ');
  if (vehicleLine) {
    pdf.setFont('helvetica', 'bold');
    pdf.text(`Vehicle: ${vehicleLine}`, margin, cursorY);
    cursorY += 5;
  }

  cursorY = Math.max(cursorY + 4, 74);


  // Line items table
  autoTable(pdf, {
    startY: cursorY,
    margin: { left: margin, right: margin },
    head: [['#', 'Description', 'Qty', 'Rate', 'Amount']],
    body: doc.items.map((item, idx) => [
      String(idx + 1),
      item.description,
      String(item.quantity),
      formatPdfAmount(item.unitPrice),
      formatPdfAmount(item.lineTotal),
    ]),
    headStyles: {
      fillColor: [28, 32, 38],
      textColor: [245, 158, 11],
      fontStyle: 'bold',
      fontSize: 9,
    },
    bodyStyles: {
      fontSize: 9,
      textColor: [31, 41, 55],
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { halign: 'left' },
      2: { cellWidth: 16, halign: 'right' },
      3: { cellWidth: 32, halign: 'right' },
      4: { cellWidth: 34, halign: 'right' },
    },
    didParseCell: (data) => {
      // Right-align Qty, Rate, and Amount headings
      // to match their corresponding item values.
      if (data.section === 'head' && [2, 3, 4].includes(data.column.index)) {
        data.cell.styles.halign = 'right';
      }
    },
  });

  const tableEndY = (pdf as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY + 20;
  let afterTableY = tableEndY + 8;

  // Totals box on the right
  const totalsX = pageWidth - margin - 70;
  pdf.setFontSize(9.5);
  pdf.setFont('helvetica', 'normal');
  pdf.setTextColor(75, 85, 99);
  pdf.text('Subtotal', totalsX, afterTableY);
  pdf.text(formatPdfAmount(doc.subtotal), pageWidth - margin, afterTableY, { align: 'right' });

  if (doc.tax > 0) {
    afterTableY += 5.5;
    pdf.text('Tax', totalsX, afterTableY);
    pdf.text(formatPdfAmount(doc.tax), pageWidth - margin, afterTableY, { align: 'right' });
  }

  afterTableY += 3;
  pdf.setDrawColor(203, 213, 225);
  pdf.line(totalsX, afterTableY, pageWidth - margin, afterTableY);
  afterTableY += 6;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11.5);
  pdf.setTextColor(17, 24, 39);
  pdf.text('Total', totalsX, afterTableY);
  pdf.text(formatPdfAmount(doc.total), pageWidth - margin, afterTableY, { align: 'right' });

  afterTableY += 10;

  // Notes
  if (doc.notes) {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.setTextColor(75, 85, 99);
    pdf.text('NOTES / TERMS', margin, afterTableY);
    afterTableY += 4.5;
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(31, 41, 55);
    const noteLines = pdf.splitTextToSize(doc.notes, pageWidth - margin * 2);
    pdf.text(noteLines, margin, afterTableY);
    afterTableY += noteLines.length * 4.5 + 6;
  }

  // Invoice-only payment section (Bank details, UPI IDs, client-side QR code)
  if (doc.type === 'invoice' && profile) {
    const hasBank = Boolean(
      profile.bankDetails.accountNumber ||
        profile.bankDetails.bankName ||
        profile.bankDetails.accountName,
    );
    const primaryUpi = profile.upiIds[0];

    if (hasBank || primaryUpi || profile.paymentNotes) {
      if (afterTableY > 225) {
        pdf.addPage();
        afterTableY = 20;
      }

      pdf.setDrawColor(226, 232, 240);
      pdf.setFillColor(248, 250, 252);
      pdf.roundedRect(margin, afterTableY, pageWidth - margin * 2, 46, 2, 2, 'FD');

      let payY = afterTableY + 7;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9.5);
      pdf.setTextColor(17, 24, 39);
      pdf.text('PAYMENT DETAILS', margin + 4, payY);
      payY += 5.5;

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.setTextColor(55, 65, 81);
      if (hasBank) {
        if (profile.bankDetails.accountName) {
          pdf.text(`Account Name: ${profile.bankDetails.accountName}`, margin + 4, payY);
          payY += 4.2;
        }
        if (profile.bankDetails.accountNumber) {
          pdf.text(`Account No: ${profile.bankDetails.accountNumber}`, margin + 4, payY);
          payY += 4.2;
        }

        if (profile.bankDetails.ifsc) {
          pdf.text(`IFSC: ${profile.bankDetails.ifsc}`, margin + 4, payY);
          payY += 4.2;
        }

        const bankLine = [
          profile.bankDetails.bankName,
          profile.bankDetails.branch,
        ]
          .filter(Boolean)
          .join(' | ');

        if (bankLine) {
          pdf.text(bankLine, margin + 4, payY);
          payY += 4.2;
        }
      }

      if (profile.upiIds.length > 0) {
        pdf.text(`UPI ID: ${profile.upiIds.join(', ')}`, margin + 4, payY);
        payY += 4.2;
      }

      if (profile.paymentNotes) {
        const pNotes = pdf.splitTextToSize(profile.paymentNotes, 115);
        pdf.text(pNotes, margin + 4, payY);
      }

      if (primaryUpi) {
        const qrDataUrl = await generateUpiQrDataUrl(
          primaryUpi,
          profile.name || 'Garage',
          doc.documentNumber,
          profile.includeAmountInQr ? doc.total : undefined,
        );
        const qrSize = 30;
        const qrX = pageWidth - margin - qrSize - 4;
        const qrY = afterTableY + 5;
        pdf.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);
        pdf.setFontSize(7.5);
        pdf.setTextColor(75, 85, 99);
        pdf.text('Scan to Pay (UPI)', qrX + qrSize / 2, qrY + qrSize + 4, { align: 'center' });
      }

      afterTableY += 52;
    }
  }

  // Document footer
  const pageHeight = pdf.internal.pageSize.getHeight();
  const footerHeading =
    doc.type === 'invoice' ? 'Thank you for your business!' : 'Thank you for considering us!';
  const footerBody =
    doc.type === 'invoice'
      ? 'We appreciate your trust in us. Kindly ensure payment is made within 15 days of receiving this invoice.'
      : 'We appreciate your interest in our services and look forward to serving you.';

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  const footerBodyLines = pdf.splitTextToSize(footerBody, pageWidth - margin * 2);
  const footerBlockHeight = 14 + footerBodyLines.length * 4.2;

  if (afterTableY + footerBlockHeight > pageHeight - margin) {
    pdf.addPage();
    afterTableY = 20;
  }

  const footerY = Math.max(afterTableY + 8, pageHeight - margin - footerBlockHeight + 4);
  pdf.setDrawColor(226, 232, 240);
  pdf.line(margin, footerY, pageWidth - margin, footerY);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.5);
  pdf.setTextColor(17, 24, 39);
  pdf.text(footerHeading, margin, footerY + 6);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(75, 85, 99);
  pdf.text(footerBodyLines, margin, footerY + 12);

  return pdf.output('blob');
}

export async function downloadDocumentPdf(
  doc: BillingDocumentWithItems,
  customer: Customer,
  profile: GarageProfile | null,
): Promise<void> {
  const blob = await generateDocumentPdfBlob(doc, customer, profile);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${doc.documentNumber}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function getDocumentPdfFile(
  doc: BillingDocumentWithItems,
  customer: Customer,
  profile: GarageProfile | null,
): Promise<File> {
  const blob = await generateDocumentPdfBlob(doc, customer, profile);
  return new File([blob], `${doc.documentNumber}.pdf`, { type: 'application/pdf' });
}

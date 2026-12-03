import type {
  BillingDocumentWithItems,
  CreateDocumentInput,
  Customer,
  CustomerInput,
  GarageProfile,
  GarageProfileInput,
} from '../../types';
import { getLocalDb } from './db';

const SYNC_PREFIX = 'sync:';

export type SyncOperation =
  | {
      id: string;
      kind: 'upsertGarageProfile';
      payload: GarageProfileInput;
      createdAt: string;
    }
  | {
      id: string;
      kind: 'createCustomer';
      tempId: string;
      payload: CustomerInput;
      createdAt: string;
    }
  | {
      id: string;
      kind: 'updateCustomer';
      customerId: string;
      payload: Partial<CustomerInput>;
      createdAt: string;
    }
  | {
      id: string;
      kind: 'createDocument';
      tempId: string;
      payload: CreateDocumentInput;
      createdAt: string;
    }
  | {
      id: string;
      kind: 'setDocumentPinned';
      documentId: string;
      isPinned: boolean;
      createdAt: string;
    };

export function isLikelyNetworkError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  if (err instanceof TypeError) return true;
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    return (
      msg.includes('failed to fetch') ||
      msg.includes('network') ||
      msg.includes('fetch') ||
      msg.includes('offline')
    );
  }
  return false;
}

export async function enqueueSyncOp(
  op:
    | { kind: 'upsertGarageProfile'; payload: GarageProfileInput }
    | { kind: 'createCustomer'; tempId: string; payload: CustomerInput }
    | { kind: 'updateCustomer'; customerId: string; payload: Partial<CustomerInput> }
    | { kind: 'createDocument'; tempId: string; payload: CreateDocumentInput }
    | { kind: 'setDocumentPinned'; documentId: string; isPinned: boolean },
): Promise<void> {
  const db = await getLocalDb();
  const id = `${SYNC_PREFIX}${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await db.put('drafts', {
    ...op,
    id,
    createdAt: new Date().toISOString(),
  });
}

export async function listPendingSyncOps(): Promise<SyncOperation[]> {
  const db = await getLocalDb();
  const all = await db.getAll('drafts');
  return all
    .filter((row) => typeof row.id === 'string' && row.id.startsWith(SYNC_PREFIX))
    .map((row) => row as unknown as SyncOperation)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function removeSyncOp(id: string): Promise<void> {
  const db = await getLocalDb();
  await db.delete('drafts', id);
}

export function buildOptimisticProfile(input: GarageProfileInput): GarageProfile {
  return {
    id: 'default',
    name: input.name.trim(),
    address: input.address.trim(),
    phone: input.phone.trim(),
    email: input.email?.trim() || null,
    logoUrl: input.logoUrl ?? null,
    bankDetails: {
      accountName: input.bankDetails?.accountName?.trim() ?? '',
      accountNumber: input.bankDetails?.accountNumber?.trim() ?? '',
      ifsc: input.bankDetails?.ifsc?.trim() ?? '',
      bankName: input.bankDetails?.bankName?.trim() ?? '',
      branch: input.bankDetails?.branch?.trim() ?? '',
    },
    upiIds: (input.upiIds ?? []).map((u) => u.trim()).filter(Boolean),
    includeAmountInQr: Boolean(input.includeAmountInQr),
    paymentNotes: input.paymentNotes?.trim() || null,
    updatedAt: new Date().toISOString(),
  };
}

export function buildOptimisticCustomer(tempId: string, input: CustomerInput): Customer {
  const now = new Date().toISOString();
  return {
    id: tempId,
    name: input.name.trim(),
    phone: input.phone?.trim() || null,
    email: input.email?.trim() || null,
    vehicleMake: input.vehicleMake?.trim() || null,
    vehicleModel: input.vehicleModel?.trim() || null,
    vehicleRegistration: input.vehicleRegistration?.trim().toUpperCase() || null,
    address: input.address?.trim() || null,
    createdAt: now,
    updatedAt: now,
  };
}

export function buildOptimisticDocument(
  tempId: string,
  input: CreateDocumentInput,
): BillingDocumentWithItems {
  const now = new Date().toISOString();
  const prefix = input.type === 'estimate' ? 'EST' : 'INV';
  const items = input.items.map((item, idx) => {
    const qty = Number(item.quantity) || 0;
    const price = Number(item.unitPrice) || 0;
    return {
      id: `${tempId}-item-${idx}`,
      documentId: tempId,
      description: item.description.trim(),
      quantity: qty,
      unitPrice: price,
      lineTotal: Number((qty * price).toFixed(2)),
      sortOrder: item.sortOrder ?? idx,
    };
  });
  const subtotal = Number(items.reduce((s, i) => s + i.lineTotal, 0).toFixed(2));
  const tax = Number((Number(input.tax) || 0).toFixed(2));
  const total = Number((subtotal + tax).toFixed(2));

  return {
    id: tempId,
    type: input.type,
    customerId: input.customerId,
    documentNumber: input.documentNumber?.trim() || `${prefix}-OFFLINE`,
    status: input.status ?? 'final',
    issueDate: input.issueDate ?? now.slice(0, 10),
    subtotal,
    tax,
    total,
    notes: input.notes?.trim() || null,
    isPinned: Boolean(input.isPinned),
    createdAt: now,
    updatedAt: now,
    items,
  };
}

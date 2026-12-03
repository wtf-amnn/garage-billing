import { getLocalDb } from '../local/db';
import {
  listPendingSyncOps,
  removeSyncOp,
  type SyncOperation,
} from '../local/syncQueue';
import { createCustomer, updateCustomer } from './customers';
import { createDocument, setDocumentPinned } from './documents';
import { upsertGarageProfile } from './garageProfile';

/**
 * Replays queued offline mutations against Supabase in FIFO order.
 * Remaps any temporary offline customer IDs to their real Supabase UUIDs.
 */
export async function flushSyncQueue(): Promise<{ synced: number; remaining: number }> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const pending = await listPendingSyncOps();
    return { synced: 0, remaining: pending.length };
  }

  const ops = await listPendingSyncOps();
  if (ops.length === 0) return { synced: 0, remaining: 0 };

  const tempCustomerIdMap = new Map<string, string>();
  let synced = 0;

  for (const op of ops) {
    try {
      await replayOp(op, tempCustomerIdMap);
      await removeSyncOp(op.id);
      synced += 1;
    } catch {
      // Stop on first failure (likely still offline) to preserve ordering
      break;
    }
  }

  const remaining = (await listPendingSyncOps()).length;
  return { synced, remaining };
}

async function replayOp(
  op: SyncOperation,
  tempCustomerIdMap: Map<string, string>,
): Promise<void> {
  const db = await getLocalDb();

  switch (op.kind) {
    case 'upsertGarageProfile': {
      await upsertGarageProfile(op.payload);
      return;
    }
    case 'createCustomer': {
      const created = await createCustomer(op.payload);
      tempCustomerIdMap.set(op.tempId, created.id);
      await db.delete('customers', op.tempId);
      return;
    }
    case 'updateCustomer': {
      const resolvedId = tempCustomerIdMap.get(op.customerId) ?? op.customerId;
      await updateCustomer(resolvedId, op.payload);
      return;
    }
    case 'createDocument': {
      const resolvedCustomerId =
        tempCustomerIdMap.get(op.payload.customerId) ?? op.payload.customerId;
      await createDocument({
        ...op.payload,
        customerId: resolvedCustomerId,
      });
      await db.delete('documents', op.tempId);
      return;
    }
    case 'setDocumentPinned': {
      await setDocumentPinned(op.documentId, op.isPinned);
      return;
    }
  }
}

import type {
  BillingDocumentWithItems,
  Customer,
  DocumentFilter,
  GarageProfile,
} from '../../types';
import { getLocalDb } from './db';

export async function getCachedGarageProfile(): Promise<GarageProfile | null> {
  const db = await getLocalDb();
  return (await db.get('garageProfile', 'default')) ?? null;
}

export async function setCachedGarageProfile(profile: GarageProfile): Promise<void> {
  const db = await getLocalDb();
  await db.put('garageProfile', profile);
}

export async function getCachedCustomers(): Promise<Customer[]> {
  const db = await getLocalDb();
  const list = await db.getAll('customers');
  return list.sort((a, b) => a.name.localeCompare(b.name));
}

export async function getCachedCustomer(id: string): Promise<Customer | null> {
  const db = await getLocalDb();
  return (await db.get('customers', id)) ?? null;
}

export async function replaceCachedCustomers(customers: Customer[]): Promise<void> {
  const db = await getLocalDb();
  const tx = db.transaction('customers', 'readwrite');
  await tx.store.clear();
  for (const customer of customers) {
    await tx.store.put(customer);
  }
  await tx.done;
}

export async function putCachedCustomer(customer: Customer): Promise<void> {
  const db = await getLocalDb();
  await db.put('customers', customer);
}

export async function getCachedDocuments(
  filter: DocumentFilter = 'all',
): Promise<BillingDocumentWithItems[]> {
  const db = await getLocalDb();
  const all = await db.getAll('documents');
  const filtered = filter === 'all' ? all : all.filter((doc) => doc.type === filter);
  return filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getCachedDocument(id: string): Promise<BillingDocumentWithItems | null> {
  const db = await getLocalDb();
  return (await db.get('documents', id)) ?? null;
}

export async function replaceCachedDocuments(
  documents: BillingDocumentWithItems[],
  filter: DocumentFilter = 'all',
): Promise<void> {
  const db = await getLocalDb();
  const tx = db.transaction('documents', 'readwrite');
  if (filter === 'all') {
    await tx.store.clear();
  } else {
    const existing = await tx.store.getAll();
    for (const doc of existing) {
      if (doc.type === filter) {
        await tx.store.delete(doc.id);
      }
    }
  }
  for (const doc of documents) {
    await tx.store.put(doc);
  }
  await tx.done;
}

export async function putCachedDocument(doc: BillingDocumentWithItems): Promise<void> {
  const db = await getLocalDb();
  await db.put('documents', doc);
}

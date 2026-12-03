import type { DocumentItemInput, DocumentType } from '../../types';
import { getLocalDb } from './db';

export interface DocumentDraft {
  id: DocumentType;
  type: DocumentType;
  customerId: string;
  issueDate: string;
  items: DocumentItemInput[];
  tax: number;
  notes: string;
  updatedAt: string;
}

export async function getDocumentDraft(type: DocumentType): Promise<DocumentDraft | null> {
  const db = await getLocalDb();
  const row = await db.get('drafts', type);
  return (row as DocumentDraft | undefined) ?? null;
}

export async function saveDocumentDraft(draft: Omit<DocumentDraft, 'id' | 'updatedAt'>): Promise<void> {
  const db = await getLocalDb();
  await db.put('drafts', {
    ...draft,
    id: draft.type,
    updatedAt: new Date().toISOString(),
  });
}

export async function clearDocumentDraft(type: DocumentType): Promise<void> {
  const db = await getLocalDb();
  await db.delete('drafts', type);
}

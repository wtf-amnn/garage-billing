import type {
  BillingDocumentWithItems,
  CreateDocumentInput,
  DocumentFilter,
  DocumentItem,
  DocumentItemInput,
  DocumentType,
  UpdateDocumentInput,
} from '../../types';
import {
  getCachedDocument,
  getCachedDocuments,
  putCachedDocument,
  replaceCachedDocuments,
} from '../local/cache';
import {
  buildOptimisticDocument,
  enqueueSyncOp,
  isLikelyNetworkError,
} from '../local/syncQueue';
import { supabase } from './supabaseClient';

interface DocumentItemRow {
  id: string;
  document_id: string;
  description: string;
  quantity: number | string;
  unit_price: number | string;
  line_total: number | string;
  sort_order: number;
}

interface DocumentRow {
  id: string;
  type: DocumentType;
  customer_id: string;
  document_number: string;
  status: 'draft' | 'final';
  issue_date: string;
  subtotal: number | string;
  tax: number | string;
  total: number | string;
  notes: string | null;
  is_pinned?: boolean | null;
  created_at: string;
  updated_at: string;
  document_items?: DocumentItemRow[];
}

function mapItemRow(row: DocumentItemRow): DocumentItem {
  return {
    id: row.id,
    documentId: row.document_id,
    description: row.description,
    quantity: Number(row.quantity),
    unitPrice: Number(row.unit_price),
    lineTotal: Number(row.line_total),
    sortOrder: row.sort_order,
  };
}

function mapDocumentRow(row: DocumentRow): BillingDocumentWithItems {
  const items = (row.document_items ?? [])
    .map(mapItemRow)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  return {
    id: row.id,
    type: row.type,
    customerId: row.customer_id,
    documentNumber: row.document_number,
    status: row.status,
    issueDate: row.issue_date,
    subtotal: Number(row.subtotal),
    tax: Number(row.tax),
    total: Number(row.total),
    notes: row.notes ?? null,
    isPinned: Boolean(row.is_pinned),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items,
  };
}

function hasIdb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function computeTotals(items: DocumentItemInput[], tax = 0) {
  const normalized = items.map((item, idx) => {
    const quantity = Number(item.quantity) || 0;
    const unitPrice = Number(item.unitPrice) || 0;
    const lineTotal =
      item.lineTotal !== undefined ? Number(item.lineTotal) : Number((quantity * unitPrice).toFixed(2));
    return {
      description: item.description.trim(),
      quantity,
      unitPrice,
      lineTotal,
      sortOrder: item.sortOrder ?? idx,
    };
  });

  const subtotal = Number(
    normalized.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2),
  );
  const safeTax = Number((Number(tax) || 0).toFixed(2));
  const total = Number((subtotal + safeTax).toFixed(2));

  return { normalized, subtotal, tax: safeTax, total };
}

export async function getNextDocumentNumber(type: DocumentType): Promise<string> {
  const prefix = type === 'estimate' ? 'EST' : 'INV';
  if (!supabase) {
    return `${prefix}-001`;
  }

  const { data, error } = await supabase
    .from('documents')
    .select('document_number')
    .eq('type', type);

  if (error) throw error;

  let maxNum = 0;
  for (const row of data ?? []) {
    const match = /(\d+)$/.exec(String((row as { document_number: string }).document_number));
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }

  return `${prefix}-${String(maxNum + 1).padStart(4, '0')}`;
}

export async function listDocuments(
  filter: DocumentFilter = 'all',
): Promise<BillingDocumentWithItems[]> {
  if (!supabase) {
    return hasIdb() ? getCachedDocuments(filter) : [];
  }

  try {
    let query = supabase
      .from('documents')
      .select('*, document_items(*)')
      .order('created_at', { ascending: false });

    if (filter !== 'all') {
      query = query.eq('type', filter);
    }

    const { data, error } = await query;
    if (error) throw error;

    const docs = ((data ?? []) as DocumentRow[]).map(mapDocumentRow);
    if (hasIdb()) {
      await replaceCachedDocuments(docs, filter);
    }
    return docs;
  } catch (err) {
    if (hasIdb()) {
      const cached = await getCachedDocuments(filter);
      if (cached.length > 0) return cached;
    }
    throw err;
  }
}

export async function getDocument(id: string): Promise<BillingDocumentWithItems | null> {
  if (!supabase) {
    return hasIdb() ? getCachedDocument(id) : null;
  }

  try {
    const { data, error } = await supabase
      .from('documents')
      .select('*, document_items(*)')
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;

    const doc = mapDocumentRow(data as DocumentRow);
    if (hasIdb()) {
      await putCachedDocument(doc);
    }
    return doc;
  } catch (err) {
    if (hasIdb()) {
      const cached = await getCachedDocument(id);
      if (cached) return cached;
    }
    throw err;
  }
}

export async function createDocument(
  input: CreateDocumentInput,
): Promise<BillingDocumentWithItems> {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }

  try {
    const documentNumber =
      input.documentNumber?.trim() || (await getNextDocumentNumber(input.type));
    const { normalized, subtotal, tax, total } = computeTotals(input.items, input.tax ?? 0);

    const { data: docData, error: docError } = await supabase
      .from('documents')
      .insert({
        type: input.type,
        customer_id: input.customerId,
        document_number: documentNumber,
        status: input.status ?? 'draft',
        issue_date: input.issueDate ?? new Date().toISOString().slice(0, 10),
        subtotal,
        tax,
        total,
        notes: input.notes?.trim() || null,
        is_pinned: Boolean(input.isPinned),
      })
      .select('*')
      .single();

    if (docError) throw docError;
    const createdDoc = docData as DocumentRow;

    let insertedItems: DocumentItemRow[] = [];
    if (normalized.length > 0) {
      const { data: itemsData, error: itemsError } = await supabase
        .from('document_items')
        .insert(
          normalized.map((item) => ({
            document_id: createdDoc.id,
            description: item.description,
            quantity: item.quantity,
            unit_price: item.unitPrice,
            line_total: item.lineTotal,
            sort_order: item.sortOrder,
          })),
        )
        .select('*');

      if (itemsError) throw itemsError;
      insertedItems = (itemsData ?? []) as DocumentItemRow[];
    }

    const fullDoc = mapDocumentRow({ ...createdDoc, document_items: insertedItems });
    if (hasIdb()) {
      await putCachedDocument(fullDoc);
    }
    return fullDoc;
  } catch (err) {
    if (hasIdb() && isLikelyNetworkError(err)) {
      const tempId = `temp-doc-${Date.now()}`;
      const optimistic = buildOptimisticDocument(tempId, input);
      await putCachedDocument(optimistic);
      await enqueueSyncOp({ kind: 'createDocument', tempId, payload: input });
      return optimistic;
    }
    throw err;
  }
}

export async function updateDocument(
  id: string,
  input: UpdateDocumentInput,
): Promise<BillingDocumentWithItems> {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }

  const existing = await getDocument(id);
  if (!existing) {
    throw new Error(`Document ${id} not found.`);
  }

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (input.customerId !== undefined) patch.customer_id = input.customerId;
  if (input.documentNumber !== undefined) patch.document_number = input.documentNumber.trim();
  if (input.status !== undefined) patch.status = input.status;
  if (input.issueDate !== undefined) patch.issue_date = input.issueDate;
  if (input.notes !== undefined) patch.notes = input.notes?.trim() || null;
  if (input.isPinned !== undefined) patch.is_pinned = Boolean(input.isPinned);

  let nextItems: DocumentItemInput[] | null = null;
  if (input.items !== undefined) {
    nextItems = input.items;
    const { subtotal, tax, total } = computeTotals(nextItems, input.tax ?? existing.tax);
    patch.subtotal = subtotal;
    patch.tax = tax;
    patch.total = total;
  } else if (input.tax !== undefined) {
    const safeTax = Number((Number(input.tax) || 0).toFixed(2));
    patch.tax = safeTax;
    patch.total = Number((existing.subtotal + safeTax).toFixed(2));
  }

  const { error: updateError } = await supabase
    .from('documents')
    .update(patch)
    .eq('id', id);

  if (updateError) throw updateError;

  if (nextItems !== null) {
    const { error: deleteError } = await supabase
      .from('document_items')
      .delete()
      .eq('document_id', id);

    if (deleteError) throw deleteError;

    const { normalized } = computeTotals(nextItems, input.tax ?? existing.tax);
    if (normalized.length > 0) {
      const { error: insertError } = await supabase.from('document_items').insert(
        normalized.map((item) => ({
          document_id: id,
          description: item.description,
          quantity: item.quantity,
          unit_price: item.unitPrice,
          line_total: item.lineTotal,
          sort_order: item.sortOrder,
        })),
      );
      if (insertError) throw insertError;
    }
  }

  const refreshed = await getDocument(id);
  if (!refreshed) {
    throw new Error(`Document ${id} could not be reloaded after update.`);
  }
  return refreshed;
}

export async function setDocumentPinned(
  id: string,
  isPinned: boolean,
): Promise<BillingDocumentWithItems> {
  const cached = hasIdb() ? await getCachedDocument(id) : null;

  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }

  try {
    const { error } = await supabase
      .from('documents')
      .update({ is_pinned: isPinned, updated_at: new Date().toISOString() })
      .eq('id', id);

    if (error) throw error;

    const refreshed = await getDocument(id);
    if (refreshed) return refreshed;
    if (cached) {
      const updated = { ...cached, isPinned, updatedAt: new Date().toISOString() };
      if (hasIdb()) await putCachedDocument(updated);
      return updated;
    }
    throw new Error(`Document ${id} not found.`);
  } catch (err) {
    if (hasIdb() && cached && isLikelyNetworkError(err)) {
      const optimistic: BillingDocumentWithItems = {
        ...cached,
        isPinned,
        updatedAt: new Date().toISOString(),
      };
      await putCachedDocument(optimistic);
      await enqueueSyncOp({ kind: 'setDocumentPinned', documentId: id, isPinned });
      return optimistic;
    }
    throw err;
  }
}

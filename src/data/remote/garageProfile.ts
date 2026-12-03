import type { BankDetails, GarageProfile, GarageProfileInput } from '../../types';
import { getCachedGarageProfile, setCachedGarageProfile } from '../local/cache';
import {
  buildOptimisticProfile,
  enqueueSyncOp,
  isLikelyNetworkError,
} from '../local/syncQueue';
import { supabase } from './supabaseClient';

const LOGO_BUCKET = 'garage-assets';

interface GarageProfileRow {
  id: 'default';
  name: string;
  address: string;
  phone: string;
  email: string | null;
  logo_url: string | null;
  bank_details: (Partial<BankDetails> & { includeAmountInQr?: boolean }) | null;
  upi_ids: string[] | null;
  payment_notes: string | null;
  updated_at: string;
}

function mapRow(row: GarageProfileRow): GarageProfile {
  return {
    id: 'default',
    name: row.name ?? '',
    address: row.address ?? '',
    phone: row.phone ?? '',
    email: row.email ?? null,
    logoUrl: row.logo_url ?? null,
    bankDetails: {
      accountName: row.bank_details?.accountName ?? '',
      accountNumber: row.bank_details?.accountNumber ?? '',
      ifsc: row.bank_details?.ifsc ?? '',
      bankName: row.bank_details?.bankName ?? '',
      branch: row.bank_details?.branch ?? '',
    },
    upiIds: Array.isArray(row.upi_ids) ? row.upi_ids : [],
    includeAmountInQr: Boolean(row.bank_details?.includeAmountInQr),
    paymentNotes: row.payment_notes ?? null,
    updatedAt: row.updated_at,
  };
}

function hasIdb(): boolean {
  return typeof indexedDB !== 'undefined';
}

export async function getGarageProfile(): Promise<GarageProfile | null> {
  if (!supabase) {
    return hasIdb() ? getCachedGarageProfile() : null;
  }

  try {
    const { data, error } = await supabase
      .from('garage_profile')
      .select('*')
      .eq('id', 'default')
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;

    const profile = mapRow(data as GarageProfileRow);
    if (hasIdb()) {
      await setCachedGarageProfile(profile);
    }
    return profile;
  } catch (err) {
    if (hasIdb()) {
      const cached = await getCachedGarageProfile();
      if (cached) return cached;
    }
    throw err;
  }
}

export async function upsertGarageProfile(input: GarageProfileInput): Promise<GarageProfile> {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }

  const payload = {
    id: 'default' as const,
    name: input.name.trim(),
    address: input.address.trim(),
    phone: input.phone.trim(),
    email: input.email?.trim() || null,
    logo_url: input.logoUrl ?? null,
    bank_details: {
      accountName: input.bankDetails?.accountName?.trim() ?? '',
      accountNumber: input.bankDetails?.accountNumber?.trim() ?? '',
      ifsc: input.bankDetails?.ifsc?.trim() ?? '',
      bankName: input.bankDetails?.bankName?.trim() ?? '',
      branch: input.bankDetails?.branch?.trim() ?? '',
      includeAmountInQr: Boolean(input.includeAmountInQr),
    },
    upi_ids: (input.upiIds ?? []).map((u) => u.trim()).filter(Boolean),
    payment_notes: input.paymentNotes?.trim() || null,
    updated_at: new Date().toISOString(),
  };

  try {
    const { data, error } = await supabase
      .from('garage_profile')
      .upsert(payload, { onConflict: 'id' })
      .select('*')
      .single();

    if (error) throw error;

    const profile = mapRow(data as GarageProfileRow);
    if (hasIdb()) {
      await setCachedGarageProfile(profile);
    }
    return profile;
  } catch (err) {
    if (hasIdb() && isLikelyNetworkError(err)) {
      const optimistic = buildOptimisticProfile(input);
      await setCachedGarageProfile(optimistic);
      await enqueueSyncOp({ kind: 'upsertGarageProfile', payload: input });
      return optimistic;
    }
    throw err;
  }
}

/**
 * Uploads or replaces the garage logo in Supabase Storage (`garage-assets` bucket)
 * and returns its public URL. Only the static logo image is stored; PDFs/QRs are never uploaded.
 */
export async function uploadGarageLogo(file: File | Blob, filename?: string): Promise<string> {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }

  const resolvedName = filename ?? (file instanceof File ? file.name : 'logo.png');
  const ext = resolvedName.split('.').pop()?.toLowerCase() || 'png';
  const objectPath = `logo.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(LOGO_BUCKET)
    .upload(objectPath, file, {
      upsert: true,
      contentType: file.type || undefined,
    });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from(LOGO_BUCKET).getPublicUrl(objectPath);
  // Append cache-buster so replaced logos refresh immediately in the UI
  return `${data.publicUrl}?v=${Date.now()}`;
}

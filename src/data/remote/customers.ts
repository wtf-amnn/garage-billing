import type { Customer, CustomerInput } from '../../types';
import {
  getCachedCustomer,
  getCachedCustomers,
  putCachedCustomer,
  replaceCachedCustomers,
} from '../local/cache';
import {
  buildOptimisticCustomer,
  enqueueSyncOp,
  isLikelyNetworkError,
} from '../local/syncQueue';
import { supabase } from './supabaseClient';

interface CustomerRow {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  vehicle_make: string | null;
  vehicle_model: string | null;
  vehicle_registration: string | null;
  address: string | null;
  created_at: string;
  updated_at: string;
}

function mapRow(row: CustomerRow): Customer {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone ?? null,
    email: row.email ?? null,
    vehicleMake: row.vehicle_make ?? null,
    vehicleModel: row.vehicle_model ?? null,
    vehicleRegistration: row.vehicle_registration ?? null,
    address: row.address ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function hasIdb(): boolean {
  return typeof indexedDB !== 'undefined';
}

export async function listCustomers(): Promise<Customer[]> {
  if (!supabase) {
    return hasIdb() ? getCachedCustomers() : [];
  }

  try {
    const { data, error } = await supabase
      .from('customers')
      .select('*')
      .order('name', { ascending: true });

    if (error) throw error;

    const customers = ((data ?? []) as CustomerRow[]).map(mapRow);
    if (hasIdb()) {
      await replaceCachedCustomers(customers);
    }
    return customers;
  } catch (err) {
    if (hasIdb()) {
      const cached = await getCachedCustomers();
      if (cached.length > 0) return cached;
    }
    throw err;
  }
}

export async function getCustomer(id: string): Promise<Customer | null> {
  if (!supabase) {
    return hasIdb() ? getCachedCustomer(id) : null;
  }

  try {
    const { data, error } = await supabase
      .from('customers')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;

    const customer = mapRow(data as CustomerRow);
    if (hasIdb()) {
      await putCachedCustomer(customer);
    }
    return customer;
  } catch (err) {
    if (hasIdb()) {
      const cached = await getCachedCustomer(id);
      if (cached) return cached;
    }
    throw err;
  }
}

export async function createCustomer(input: CustomerInput): Promise<Customer> {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }

  const payload = {
    name: input.name.trim(),
    phone: input.phone?.trim() || null,
    email: input.email?.trim() || null,
    vehicle_make: input.vehicleMake?.trim() || null,
    vehicle_model: input.vehicleModel?.trim() || null,
    vehicle_registration: input.vehicleRegistration?.trim().toUpperCase() || null,
    address: input.address?.trim() || null,
  };

  try {
    const { data, error } = await supabase
      .from('customers')
      .insert(payload)
      .select('*')
      .single();

    if (error) throw error;

    const customer = mapRow(data as CustomerRow);
    if (hasIdb()) {
      await putCachedCustomer(customer);
    }
    return customer;
  } catch (err) {
    if (hasIdb() && isLikelyNetworkError(err)) {
      const tempId = `temp-cust-${Date.now()}`;
      const optimistic = buildOptimisticCustomer(tempId, input);
      await putCachedCustomer(optimistic);
      await enqueueSyncOp({ kind: 'createCustomer', tempId, payload: input });
      return optimistic;
    }
    throw err;
  }
}

export async function updateCustomer(
  id: string,
  input: Partial<CustomerInput>,
): Promise<Customer> {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }

  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (input.name !== undefined) payload.name = input.name.trim();
  if (input.phone !== undefined) payload.phone = input.phone?.trim() || null;
  if (input.email !== undefined) payload.email = input.email?.trim() || null;
  if (input.vehicleMake !== undefined) payload.vehicle_make = input.vehicleMake?.trim() || null;
  if (input.vehicleModel !== undefined) payload.vehicle_model = input.vehicleModel?.trim() || null;
  if (input.vehicleRegistration !== undefined) {
    payload.vehicle_registration = input.vehicleRegistration?.trim().toUpperCase() || null;
  }
  if (input.address !== undefined) payload.address = input.address?.trim() || null;

  try {
    const { data, error } = await supabase
      .from('customers')
      .update(payload)
      .eq('id', id)
      .select('*')
      .single();

    if (error) throw error;

    const customer = mapRow(data as CustomerRow);
    if (hasIdb()) {
      await putCachedCustomer(customer);
    }
    return customer;
  } catch (err) {
    if (hasIdb() && isLikelyNetworkError(err)) {
      const existing = await getCachedCustomer(id);
      if (existing) {
        const updated: Customer = {
          ...existing,
          ...input,
          name: input.name !== undefined ? input.name.trim() : existing.name,
          phone: input.phone !== undefined ? input.phone?.trim() || null : existing.phone,
          email: input.email !== undefined ? input.email?.trim() || null : existing.email,
          vehicleMake:
            input.vehicleMake !== undefined
              ? input.vehicleMake?.trim() || null
              : existing.vehicleMake,
          vehicleModel:
            input.vehicleModel !== undefined
              ? input.vehicleModel?.trim() || null
              : existing.vehicleModel,
          vehicleRegistration:
            input.vehicleRegistration !== undefined
              ? input.vehicleRegistration?.trim().toUpperCase() || null
              : existing.vehicleRegistration,
          address: input.address !== undefined ? input.address?.trim() || null : existing.address,
          updatedAt: new Date().toISOString(),
        };
        await putCachedCustomer(updated);
        await enqueueSyncOp({ kind: 'updateCustomer', customerId: id, payload: input });
        return updated;
      }
    }
    throw err;
  }
}

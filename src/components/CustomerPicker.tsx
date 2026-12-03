import { useEffect, useMemo, useState } from 'react';
import { Car, Check, Phone, Search, UserPlus } from 'lucide-react';
import { getCachedCustomers } from '../data/local/cache';
import { createCustomer, listCustomers } from '../data/remote';
import type { Customer, CustomerInput } from '../types';
import { CustomerForm } from './CustomerForm';
import { inputClassName } from './FormField';

interface CustomerPickerProps {
  selectedCustomerId: string;
  onSelect: (customer: Customer) => void;
}

export function CustomerPicker({ selectedCustomerId, onSelect }: CustomerPickerProps) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [addingNew, setAddingNew] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const cached = await getCachedCustomers();
        if (!cancelled && cached.length > 0) {
          setCustomers(cached);
          setLoading(false);
        }
      } catch {
        // Ignore cache error
      }
      try {
        const remote = await listCustomers();
        if (!cancelled) {
          setCustomers(remote);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const selected = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) ?? null,
    [customers, selectedCustomerId],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.phone?.toLowerCase().includes(q) ?? false) ||
        (c.vehicleRegistration?.toLowerCase().includes(q) ?? false),
    );
  }, [customers, search]);

  async function handleCreateNew(input: CustomerInput) {
    const created = await createCustomer(input);
    setCustomers((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
    onSelect(created);
    setAddingNew(false);
  }

  if (addingNew) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wider text-garage-accent">
            New Customer
          </p>
          <button
            type="button"
            onClick={() => setAddingNew(false)}
            className="text-xs text-garage-muted hover:text-garage-text"
          >
            Back to list
          </button>
        </div>
        <CustomerForm
          submitLabel="Save & Select"
          onSubmit={handleCreateNew}
          onCancel={() => setAddingNew(false)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-garage-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer by name, phone, or reg..."
            className={`${inputClassName} pl-9`}
          />
        </div>
        <button
          type="button"
          onClick={() => setAddingNew(true)}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-garage-accent/60 bg-garage-accent/10 px-3 py-2 text-xs font-semibold text-garage-accent hover:bg-garage-accent/20"
        >
          <UserPlus className="h-3.5 w-3.5" />
          New
        </button>
      </div>

      {selected && (
        <div className="flex items-center justify-between rounded-lg border border-garage-accent bg-garage-accent/10 px-3 py-2 text-xs">
          <div>
            <p className="font-semibold text-garage-text">{selected.name}</p>
            <p className="text-garage-muted">
              {selected.phone || 'No phone on file'}
              {selected.vehicleRegistration ? ` · ${selected.vehicleRegistration}` : ''}
            </p>
          </div>
          <Check className="h-4 w-4 text-garage-accent" />
        </div>
      )}

      {loading && customers.length === 0 ? (
        <p className="text-xs text-garage-muted">Loading customers...</p>
      ) : filtered.length === 0 ? (
        <p className="rounded-lg border border-dashed border-garage-border p-3 text-center text-xs text-garage-muted">
          No matching customers. Tap &ldquo;New&rdquo; to add one.
        </p>
      ) : (
        <ul className="max-h-44 divide-y divide-garage-border overflow-y-auto rounded-lg border border-garage-border bg-garage-elevated">
          {filtered.map((c) => {
            const isSelected = c.id === selectedCustomerId;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => onSelect(c)}
                  className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs transition ${
                    isSelected ? 'bg-garage-accent/15 text-garage-text' : 'hover:bg-garage-surface'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-garage-text">{c.name}</p>
                    <div className="flex flex-wrap gap-2 text-[11px] text-garage-muted">
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3 w-3" />
                        {c.phone || 'No phone'}
                      </span>
                      {c.vehicleRegistration && (
                        <span className="inline-flex items-center gap-1">
                          <Car className="h-3 w-3" />
                          {c.vehicleRegistration}
                        </span>
                      )}
                    </div>
                  </div>
                  {isSelected && <Check className="h-4 w-4 shrink-0 text-garage-accent" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

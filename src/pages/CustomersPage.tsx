import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Car, ChevronRight, Phone, Plus, Search, UserPlus, Users } from 'lucide-react';
import { CustomerForm, inputClassName } from '../components';
import { getCachedCustomers } from '../data/local/cache';
import { createCustomer, listCustomers, updateCustomer } from '../data/remote';
import type { Customer, CustomerInput } from '../types';

type ViewMode = { kind: 'list' } | { kind: 'add' } | { kind: 'edit'; customer: Customer };

function formatVehicleSummary(c: Customer): string | null {
  const parts = [c.vehicleMake, c.vehicleModel].filter(Boolean).join(' ');
  if (parts && c.vehicleRegistration) return `${parts} · ${c.vehicleRegistration}`;
  return parts || c.vehicleRegistration || null;
}

export function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [view, setView] = useState<ViewMode>({ kind: 'list' });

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
        // Ignore cache read error
      }

      try {
        const remote = await listCustomers();
        if (!cancelled) {
          setCustomers(remote);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load customers.');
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

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) => {
      return (
        c.name.toLowerCase().includes(q) ||
        (c.phone?.toLowerCase().includes(q) ?? false) ||
        (c.vehicleRegistration?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [customers, search]);

  async function handleCreate(input: CustomerInput) {
    const created = await createCustomer(input);
    setCustomers((prev) =>
      [...prev, created].sort((a, b) => a.name.localeCompare(b.name)),
    );
    setView({ kind: 'list' });
  }

  async function handleUpdate(id: string, input: CustomerInput) {
    const updated = await updateCustomer(id, input);
    setCustomers((prev) =>
      prev
        .map((c) => (c.id === id ? updated : c))
        .sort((a, b) => a.name.localeCompare(b.name)),
    );
    setView({ kind: 'list' });
  }

  if (view.kind === 'add') {
    return (
      <section className="space-y-4">
        <header className="flex items-center gap-3 border-b border-garage-border pb-3">
          <button
            type="button"
            onClick={() => setView({ kind: 'list' })}
            aria-label="Back to customers"
            className="rounded-lg border border-garage-border bg-garage-surface p-2 text-garage-text hover:border-garage-accent"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-garage-text">Add Customer</h1>
            <p className="text-xs text-garage-muted">Only name is required.</p>
          </div>
        </header>
        <CustomerForm onSubmit={handleCreate} onCancel={() => setView({ kind: 'list' })} />
      </section>
    );
  }

  if (view.kind === 'edit') {
    return (
      <section className="space-y-4">
        <header className="flex items-center gap-3 border-b border-garage-border pb-3">
          <button
            type="button"
            onClick={() => setView({ kind: 'list' })}
            aria-label="Back to customers"
            className="rounded-lg border border-garage-border bg-garage-surface p-2 text-garage-text hover:border-garage-accent"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-garage-text">
              {view.customer.name}
            </h1>
            <p className="text-xs text-garage-muted">Edit customer &amp; vehicle details</p>
          </div>
        </header>
        <CustomerForm
          initialCustomer={view.customer}
          onSubmit={(input) => handleUpdate(view.customer.id, input)}
          onCancel={() => setView({ kind: 'list' })}
        />
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <header className="flex items-center justify-between border-b border-garage-border pb-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-garage-text">Customers</h1>
          <p className="text-sm text-garage-muted">
            {customers.length} {customers.length === 1 ? 'customer' : 'customers'} saved
          </p>
        </div>
        <button
          type="button"
          onClick={() => setView({ kind: 'add' })}
          className="inline-flex items-center gap-1.5 rounded-xl bg-garage-accent px-3.5 py-2 text-xs font-bold text-garage-bg shadow transition hover:bg-garage-accentHover"
        >
          <Plus className="h-4 w-4" />
          Add Customer
        </button>
      </header>

      {customers.length > 0 && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-garage-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, phone, or reg no..."
            aria-label="Search customers"
            className={`${inputClassName} pl-9`}
          />
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-garage-danger/40 bg-garage-danger/10 px-3 py-2 text-xs text-garage-danger">
          {error}
        </div>
      )}

      {loading && customers.length === 0 ? (
        <div className="rounded-xl border border-garage-border bg-garage-surface p-6 text-center text-sm text-garage-muted">
          Loading customers...
        </div>
      ) : customers.length === 0 ? (
        <div className="flex flex-col items-center justify-center space-y-3 rounded-xl border border-dashed border-garage-border bg-garage-surface px-6 py-10 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-garage-elevated text-garage-accent">
            <Users className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-garage-text">No customers yet</p>
            <p className="text-xs text-garage-muted">
              Add a customer to attach them to estimates and invoices.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setView({ kind: 'add' })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-garage-accent px-4 py-2.5 text-xs font-bold text-garage-bg shadow hover:bg-garage-accentHover"
          >
            <UserPlus className="h-4 w-4" />
            Add First Customer
          </button>
        </div>
      ) : filteredCustomers.length === 0 ? (
        <div className="rounded-xl border border-garage-border bg-garage-surface p-6 text-center text-sm text-garage-muted">
          No customers match &ldquo;{search}&rdquo;.
        </div>
      ) : (
        <ul className="divide-y divide-garage-border overflow-hidden rounded-xl border border-garage-border bg-garage-surface">
          {filteredCustomers.map((customer) => {
            const vehicle = formatVehicleSummary(customer);
            return (
              <li key={customer.id}>
                <button
                  type="button"
                  onClick={() => setView({ kind: 'edit', customer })}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-garage-elevated"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="truncate text-sm font-semibold text-garage-text">
                      {customer.name}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      {customer.phone ? (
                        <span className="inline-flex items-center gap-1 text-garage-muted">
                          <Phone className="h-3 w-3 text-garage-accent" />
                          {customer.phone}
                        </span>
                      ) : (
                        <span className="rounded bg-garage-elevated px-1.5 py-0.5 text-[11px] text-garage-muted">
                          No phone on file
                        </span>
                      )}
                      {vehicle && (
                        <span className="inline-flex items-center gap-1 text-garage-muted">
                          <Car className="h-3 w-3" />
                          {vehicle}
                        </span>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-garage-muted" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

import { useState, type FormEvent } from 'react';
import { Save, X } from 'lucide-react';
import type { Customer, CustomerInput } from '../types';
import { FormField, inputClassName } from './FormField';

interface CustomerFormProps {
  initialCustomer?: Customer | null;
  submitLabel?: string;
  onSubmit: (input: CustomerInput) => Promise<void>;
  onCancel?: () => void;
}

export function CustomerForm({
  initialCustomer,
  submitLabel,
  onSubmit,
  onCancel,
}: CustomerFormProps) {
  const [name, setName] = useState(initialCustomer?.name ?? '');
  const [phone, setPhone] = useState(initialCustomer?.phone ?? '');
  const [email, setEmail] = useState(initialCustomer?.email ?? '');
  const [vehicleMake, setVehicleMake] = useState(initialCustomer?.vehicleMake ?? '');
  const [vehicleModel, setVehicleModel] = useState(initialCustomer?.vehicleModel ?? '');
  const [vehicleRegistration, setVehicleRegistration] = useState(
    initialCustomer?.vehicleRegistration ?? '',
  );
  const [address, setAddress] = useState(initialCustomer?.address ?? '');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function validate(): Record<string, string> {
    const next: Record<string, string> = {};
    if (!name.trim()) {
      next.name = 'Customer name is required.';
    }
    if (phone.trim() && !/^[+\d][\d\s-]{6,18}$/.test(phone.trim())) {
      next.phone = 'Enter a valid phone number or leave blank.';
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'Enter a valid email address.';
    }
    return next;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitError(null);

    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        name: name.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null,
        vehicleMake: vehicleMake.trim() || null,
        vehicleModel: vehicleModel.trim() || null,
        vehicleRegistration: vehicleRegistration.trim().toUpperCase() || null,
        address: address.trim() || null,
      });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to save customer.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {submitError && (
        <div className="rounded-lg border border-garage-danger/40 bg-garage-danger/10 px-3 py-2 text-xs text-garage-danger">
          {submitError}
        </div>
      )}

      <div className="space-y-3 rounded-xl border border-garage-border bg-garage-surface p-4">
        <FormField label="Customer Name" htmlFor="cust-name" required error={errors.name}>
          <input
            id="cust-name"
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setErrors((prev) => ({ ...prev, name: '' }));
            }}
            placeholder="e.g. Rahul Sharma"
            className={inputClassName}
          />
        </FormField>

        <FormField
          label="Phone"
          htmlFor="cust-phone"
          error={errors.phone}
        >
          <input
            id="cust-phone"
            type="tel"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              setErrors((prev) => ({ ...prev, phone: '' }));
            }}
            placeholder="+91 98765 43210"
            className={inputClassName}
          />
        </FormField>

        <FormField label="Email" htmlFor="cust-email" error={errors.email}>
          <input
            id="cust-email"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setErrors((prev) => ({ ...prev, email: '' }));
            }}
            placeholder="customer@example.com"
            className={inputClassName}
          />
        </FormField>

        <FormField label="Address" htmlFor="cust-address">
          <textarea
            id="cust-address"
            rows={2}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Street, area, city"
            className={inputClassName}
          />
        </FormField>
      </div>

      <div className="space-y-3 rounded-xl border border-garage-border bg-garage-surface p-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-garage-accent">
          Vehicle Details (Optional)
        </h3>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Make" htmlFor="cust-make">
            <input
              id="cust-make"
              type="text"
              value={vehicleMake}
              onChange={(e) => setVehicleMake(e.target.value)}
              placeholder="e.g. Maruti"
              className={inputClassName}
            />
          </FormField>
          <FormField label="Model" htmlFor="cust-model">
            <input
              id="cust-model"
              type="text"
              value={vehicleModel}
              onChange={(e) => setVehicleModel(e.target.value)}
              placeholder="e.g. Swift"
              className={inputClassName}
            />
          </FormField>
        </div>
        <FormField label="Registration Number" htmlFor="cust-reg">
          <input
            id="cust-reg"
            type="text"
            value={vehicleRegistration}
            onChange={(e) => setVehicleRegistration(e.target.value.toUpperCase())}
            placeholder="e.g. MH 01 AB 1234"
            className={inputClassName}
          />
        </FormField>
      </div>

      <div className="flex gap-3">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-garage-border bg-garage-surface px-4 py-3 text-sm font-semibold text-garage-text hover:bg-garage-elevated"
          >
            <X className="h-4 w-4" />
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={saving}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-garage-accent px-4 py-3 text-sm font-bold text-garage-bg shadow transition hover:bg-garage-accentHover disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : submitLabel ?? (initialCustomer ? 'Save Changes' : 'Add Customer')}
        </button>
      </div>
    </form>
  );
}

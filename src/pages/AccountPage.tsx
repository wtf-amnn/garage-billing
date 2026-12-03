import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Building2, Eye, EyeOff, ImagePlus, Lock, LogOut, Plus, Save, Trash2, Upload, X } from 'lucide-react';
import { FormField, SectionCard, inputClassName } from '../components';
import { getCachedGarageProfile } from '../data/local/cache';
import {
  getGarageProfile,
  signOutDevice,
  uploadGarageLogo,
  upsertGarageProfile,
  verifyOwnerPassword,
} from '../data/remote';
import { prepareLogoFile } from '../lib/imageResize';
import type { GarageProfile, GarageProfileInput } from '../types';

interface FormState {
  name: string;
  address: string;
  phone: string;
  email: string;
  logoUrl: string | null;
  accountName: string;
  accountNumber: string;
  ifsc: string;
  bankName: string;
  branch: string;
  upiIds: string[];
  includeAmountInQr: boolean;
  paymentNotes: string;
}

const EMPTY_FORM: FormState = {
  name: '',
  address: '',
  phone: '',
  email: '',
  logoUrl: null,
  accountName: '',
  accountNumber: '',
  ifsc: '',
  bankName: '',
  branch: '',
  upiIds: [''],
  includeAmountInQr: false,
  paymentNotes: '',
};

const ALLOWED_LOGO_TYPES = new Set(['image/jpeg', 'image/png', 'image/svg+xml']);
const ALLOWED_LOGO_EXTS = ['.jpg', '.jpeg', '.png', '.svg'];

function profileToForm(profile: GarageProfile): FormState {
  return {
    name: profile.name,
    address: profile.address,
    phone: profile.phone,
    email: profile.email ?? '',
    logoUrl: profile.logoUrl,
    accountName: profile.bankDetails.accountName,
    accountNumber: profile.bankDetails.accountNumber,
    ifsc: profile.bankDetails.ifsc,
    bankName: profile.bankDetails.bankName,
    branch: profile.bankDetails.branch ?? '',
    upiIds: profile.upiIds.length > 0 ? profile.upiIds : [''],
    includeAmountInQr: profile.includeAmountInQr,
    paymentNotes: profile.paymentNotes ?? '',
  };
}

function formToInput(form: FormState): GarageProfileInput {
  return {
    name: form.name,
    address: form.address,
    phone: form.phone,
    email: form.email || null,
    logoUrl: form.logoUrl,
    bankDetails: {
      accountName: form.accountName,
      accountNumber: form.accountNumber,
      ifsc: form.ifsc,
      bankName: form.bankName,
      branch: form.branch,
    },
    upiIds: form.upiIds.map((u) => u.trim()).filter(Boolean),
    includeAmountInQr: form.includeAmountInQr,
    paymentNotes: form.paymentNotes || null,
  };
}

export function AccountPage() {
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [pendingAction, setPendingAction] = useState<
    | { kind: 'saveProfile' }
    | { kind: 'uploadLogo'; file: File }
    | null
  >(null);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [verifyingPassword, setVerifyingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const isDirtyRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      // 1. Instant read from IndexedDB cache
      try {
        const cached = await getCachedGarageProfile();
        if (!cancelled && cached && !isDirtyRef.current) {
          setForm(profileToForm(cached));
          setLoading(false);
        }
      } catch {
        // Ignore cache read error; remote fetch follows
      }

      // 2. Reconcile with Supabase
      try {
        const remote = await getGarageProfile();
        if (!cancelled && remote && !isDirtyRef.current) {
          setForm(profileToForm(remote));
        }
      } catch (err) {
        if (!cancelled) {
          setStatusMessage({
            type: 'error',
            text: err instanceof Error ? err.message : 'Failed to load garage profile',
          });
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

  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
    isDirtyRef.current = true;
    setStatusMessage(null);
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function validate(): Record<string, string> {
    const errors: Record<string, string> = {};
    if (!form.name.trim()) {
      errors.name = 'Garage name is required.';
    }
    if (form.phone.trim() && !/^[+\d][\d\s-]{6,18}$/.test(form.phone.trim())) {
      errors.phone = 'Enter a valid phone number.';
    }
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errors.email = 'Enter a valid email address.';
    }
    return errors;
  }

  async function handleLogoChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setLogoError(null);
    setStatusMessage(null);

    const lowerName = file.name.toLowerCase();
    const validExt = ALLOWED_LOGO_EXTS.some((ext) => lowerName.endsWith(ext));
    const validType = ALLOWED_LOGO_TYPES.has(file.type);

    if (!validExt && !validType) {
      setLogoError('Only JPG, PNG, or SVG files are supported.');
      return;
    }

    setConfirmPassword('');
    setPasswordError(null);
    setPendingAction({ kind: 'uploadLogo', file });
  }

  async function executeLogoUpload(file: File) {
    setUploadingLogo(true);
    try {
      const prepared = await prepareLogoFile(file);
      const publicUrl = await uploadGarageLogo(prepared, file.name);
      const nextForm = { ...form, logoUrl: publicUrl };
      setForm(nextForm);

      // Persist immediately if garage name is already filled so logo survives refresh
      if (nextForm.name.trim()) {
        await upsertGarageProfile(formToInput(nextForm));
        isDirtyRef.current = false;
        setStatusMessage({ type: 'success', text: 'Logo uploaded and profile updated.' });
      } else {
        isDirtyRef.current = true;
        setStatusMessage({
          type: 'success',
          text: 'Logo uploaded. Enter Garage Name and tap Save Profile.',
        });
      }
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Logo upload failed.');
    } finally {
      setUploadingLogo(false);
    }
  }

  async function executeSaveProfile() {
    setSaving(true);
    try {
      const saved = await upsertGarageProfile(formToInput(form));
      isDirtyRef.current = false;
      setForm(profileToForm(saved));
      setStatusMessage({ type: 'success', text: 'Garage profile saved.' });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save garage profile.',
      });
    } finally {
      setSaving(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setStatusMessage(null);

    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setConfirmPassword('');
    setPasswordError(null);
    setPendingAction({ kind: 'saveProfile' });
  }

  function handleUpiChange(index: number, value: string) {
    const next = [...form.upiIds];
    next[index] = value;
    updateField('upiIds', next);
  }

  function addUpiField() {
    updateField('upiIds', [...form.upiIds, '']);
  }

  function removeUpiField(index: number) {
    const next = form.upiIds.filter((_, i) => i !== index);
    updateField('upiIds', next.length > 0 ? next : ['']);
  }

  async function handleConfirmPassword(e: FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    if (!confirmPassword) {
      setPasswordError('Please enter your password.');
      return;
    }

    setVerifyingPassword(true);
    try {
      const valid = await verifyOwnerPassword(confirmPassword);
      if (!valid) {
        setPasswordError('Incorrect password.');
        return;
      }

      const action = pendingAction;
      setPendingAction(null);
      setConfirmPassword('');
      setShowConfirmPassword(false);

      if (action?.kind === 'uploadLogo') {
        await executeLogoUpload(action.file);
      } else if (action?.kind === 'saveProfile') {
        await executeSaveProfile();
      }
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Failed to verify password.');
    } finally {
      setVerifyingPassword(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await signOutDevice();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-4">
        <header className="flex items-start justify-between gap-3 border-b border-garage-border pb-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-garage-text">Account</h1>
          </div>
          <button
            type="button"
            disabled={loggingOut}
            onClick={handleLogout}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-garage-border bg-garage-surface px-3 py-2 text-xs font-semibold text-garage-muted hover:border-garage-danger/50 hover:text-garage-danger disabled:opacity-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            {loggingOut ? 'Logging out...' : 'Logout'}
          </button>
        </header>

      {loading && (
        <div className="rounded-lg border border-garage-border bg-garage-surface px-3 py-2 text-xs text-garage-muted">
          Loading garage profile...
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className={`rounded-lg border px-3 py-2 text-xs font-medium ${
            statusMessage.type === 'success'
              ? 'border-garage-success/40 bg-garage-success/10 text-garage-success'
              : 'border-garage-danger/40 bg-garage-danger/10 text-garage-danger'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      <SectionCard title="Garage Details">
        <FormField label="Garage Name" htmlFor="garage-name" required error={fieldErrors.name}>
          <input
            id="garage-name"
            type="text"
            value={form.name}
            onChange={(e) => updateField('name', e.target.value)}
            placeholder="e.g. Apex Auto Works"
            className={inputClassName}
          />
        </FormField>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Phone" htmlFor="garage-phone" error={fieldErrors.phone}>
            <input
              id="garage-phone"
              type="tel"
              value={form.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              placeholder="+91 98765 43210"
              className={inputClassName}
            />
          </FormField>

          <FormField label="Email (Optional)" htmlFor="garage-email" error={fieldErrors.email}>
            <input
              id="garage-email"
              type="email"
              value={form.email}
              onChange={(e) => updateField('email', e.target.value)}
              placeholder="billing@garage.com"
              className={inputClassName}
            />
          </FormField>
        </div>

        <FormField label="Address" htmlFor="garage-address">
          <textarea
            id="garage-address"
            rows={2}
            value={form.address}
            onChange={(e) => updateField('address', e.target.value)}
            placeholder="Workshop street address, city, PIN"
            className={inputClassName}
          />
        </FormField>
      </SectionCard>

      <SectionCard title="Garage Logo" subtitle="JPG, PNG, or SVG">
        <div className="flex items-center gap-4">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-garage-border bg-garage-elevated">
            {form.logoUrl ? (
              <img
                src={form.logoUrl}
                alt="Garage logo"
                className="h-full w-full object-contain p-1.5"
              />
            ) : (
              <Building2 className="h-8 w-8 text-garage-muted/60" />
            )}
          </div>

          <div className="flex-1 space-y-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.svg,image/jpeg,image/png,image/svg+xml"
              onChange={handleLogoChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingLogo}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-garage-border bg-garage-elevated px-3 py-2 text-xs font-semibold text-garage-text transition hover:border-garage-accent hover:text-garage-accent disabled:opacity-50"
            >
              {form.logoUrl ? <Upload className="h-4 w-4" /> : <ImagePlus className="h-4 w-4" />}
              {uploadingLogo ? 'Uploading...' : form.logoUrl ? 'Replace Logo' : 'Upload Logo'}
            </button>
          </div>
        </div>
        {logoError && <p className="text-xs text-garage-danger">{logoError}</p>}
      </SectionCard>

      <SectionCard title="Bank Details">
        <FormField label="Account Holder Name" htmlFor="bank-account-name">
          <input
            id="bank-account-name"
            type="text"
            value={form.accountName}
            onChange={(e) => updateField('accountName', e.target.value)}
            placeholder="e.g. Apex Auto Works"
            className={inputClassName}
          />
        </FormField>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Account Number" htmlFor="bank-account-number">
            <input
              id="bank-account-number"
              type="text"
              value={form.accountNumber}
              onChange={(e) => updateField('accountNumber', e.target.value)}
              placeholder="000123456789"
              className={inputClassName}
            />
          </FormField>

          <FormField label="IFSC / Routing Code" htmlFor="bank-ifsc">
            <input
              id="bank-ifsc"
              type="text"
              value={form.ifsc}
              onChange={(e) => updateField('ifsc', e.target.value.toUpperCase())}
              placeholder="HDFC0001234"
              className={inputClassName}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Bank Name" htmlFor="bank-name">
            <input
              id="bank-name"
              type="text"
              value={form.bankName}
              onChange={(e) => updateField('bankName', e.target.value)}
              placeholder="e.g. HDFC Bank"
              className={inputClassName}
            />
          </FormField>

          <FormField label="Branch (Optional)" htmlFor="bank-branch">
            <input
              id="bank-branch"
              type="text"
              value={form.branch}
              onChange={(e) => updateField('branch', e.target.value)}
              placeholder="e.g. Indiranagar"
              className={inputClassName}
            />
          </FormField>
        </div>
      </SectionCard>

      <SectionCard
        title="UPI Details"
        subtitle="Primary UPI ID is used for invoice payment QR codes"
        action={
          <button
            type="button"
            onClick={addUpiField}
            className="inline-flex items-center gap-1 rounded-md border border-garage-border bg-garage-elevated px-2.5 py-1 text-xs font-medium text-garage-text hover:border-garage-accent hover:text-garage-accent"
          >
            <Plus className="h-3.5 w-3.5" />
            Add UPI
          </button>
        }
      >
        <div className="space-y-2">
          {form.upiIds.map((upi, index) => (
            <div key={index} className="flex items-center gap-2">
              <input
                type="text"
                aria-label={`UPI ID ${index + 1}`}
                value={upi}
                onChange={(e) => handleUpiChange(index, e.target.value)}
                placeholder="e.g. garage@okaxis"
                className={inputClassName}
              />
              {form.upiIds.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeUpiField(index)}
                  aria-label={`Remove UPI ID ${index + 1}`}
                  className="rounded-lg border border-garage-border bg-garage-elevated p-2 text-garage-muted hover:border-garage-danger hover:text-garage-danger"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg border border-garage-border bg-garage-elevated px-3 py-2.5">
          <div className="space-y-0.5">
            <label
              htmlFor="include-amount-qr"
              className="block text-xs font-semibold text-garage-text"
            >
              Include Invoice Amount in UPI QR Code
            </label>
            <p className="text-[11px] text-garage-muted">
              {form.includeAmountInQr
                ? 'Prefills the exact invoice total when customers scan the QR.'
                : 'Customers enter the payment amount manually after scanning.'}
            </p>
          </div>
          <button
            id="include-amount-qr"
            type="button"
            role="switch"
            aria-checked={form.includeAmountInQr}
            onClick={() => updateField('includeAmountInQr', !form.includeAmountInQr)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-garage-accent ${
              form.includeAmountInQr ? 'bg-garage-accent' : 'bg-garage-border'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-garage-bg shadow transition ${
                form.includeAmountInQr ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <FormField label="Payment Notes (Optional)" htmlFor="payment-notes">
          <textarea
            id="payment-notes"
            rows={2}
            value={form.paymentNotes}
            onChange={(e) => updateField('paymentNotes', e.target.value)}
            placeholder="e.g. Cheques payable to Apex Auto Works"
            className={inputClassName}
          />
        </FormField>
      </SectionCard>

      <button
        type="submit"
        disabled={saving}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-garage-accent px-4 py-3 text-sm font-bold text-garage-bg shadow transition hover:bg-garage-accentHover disabled:opacity-60"
      >
        <Save className="h-4 w-4" />
        {saving ? 'Saving Profile...' : 'Save Profile'}
      </button>
    </form>

    {pendingAction && (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-password-title"
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
      >
        <form
          onSubmit={handleConfirmPassword}
          className="w-full max-w-sm space-y-4 rounded-2xl border border-garage-border bg-garage-surface p-5 shadow-xl"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-garage-accent/15 text-garage-accent">
                <Lock className="h-4 w-4" />
              </div>
              <div>
                <h2 id="confirm-password-title" className="text-sm font-bold text-garage-text">
                  Confirm Password
                </h2>
                <p className="text-xs text-garage-muted">
                  Enter your password to save these changes.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setPendingAction(null);
                setConfirmPassword('');
                setPasswordError(null);
                setShowConfirmPassword(false);
              }}
              aria-label="Cancel"
              className="rounded-lg p-1 text-garage-muted hover:text-garage-text"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {passwordError && (
            <div
              role="alert"
              className="rounded-lg border border-garage-danger/40 bg-garage-danger/10 px-3 py-2 text-xs font-medium text-garage-danger"
            >
              {passwordError}
            </div>
          )}

          <div className="relative">
            <input
              type={showConfirmPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Enter password"
              className={`${inputClassName} pr-10`}
              autoFocus
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 flex items-center px-3 text-garage-muted hover:text-garage-text"
            >
              {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setPendingAction(null);
                setConfirmPassword('');
                setPasswordError(null);
                setShowConfirmPassword(false);
              }}
              className="rounded-xl border border-garage-border bg-garage-bg px-3 py-2.5 text-xs font-semibold text-garage-text hover:border-garage-accent"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={verifyingPassword}
              className="rounded-xl bg-garage-accent px-3 py-2.5 text-xs font-bold text-garage-bg hover:bg-garage-accentHover disabled:opacity-50"
            >
              {verifyingPassword ? 'Verifying...' : 'Confirm & Save'}
            </button>
          </div>
        </form>
      </div>
    )}
    </>
  );
}

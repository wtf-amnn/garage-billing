import type { ReactNode } from 'react';

export const inputClassName =
  'w-full rounded-lg border border-garage-border bg-garage-elevated px-3 py-2 text-sm text-garage-text placeholder:text-garage-muted/60 focus:border-garage-accent focus:outline-none focus:ring-1 focus:ring-garage-accent';

interface FormFieldProps {
  label: string;
  htmlFor?: string;
  required?: boolean;
  error?: string | null;
  hint?: string;
  children: ReactNode;
}

export function FormField({
  label,
  htmlFor,
  required,
  error,
  hint,
  children,
}: FormFieldProps) {
  return (
    <div className="space-y-1">
      <label htmlFor={htmlFor} className="block text-xs font-medium text-garage-muted">
        {label}
        {required && <span className="ml-1 text-garage-accent">*</span>}
      </label>
      {children}
      {error && <p className="text-xs text-garage-danger">{error}</p>}
      {!error && hint && <p className="text-xs text-garage-muted/80">{hint}</p>}
    </div>
  );
}

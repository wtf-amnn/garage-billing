import type { ReactNode } from 'react';

interface SectionCardProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
}

export function SectionCard({ title, subtitle, action, children }: SectionCardProps) {
  return (
    <section className="rounded-xl border border-garage-border bg-garage-surface p-4 shadow-sm">
      <div className="mb-3 flex items-start justify-between gap-3 border-b border-garage-border/70 pb-2.5">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-garage-accent">
            {title}
          </h2>
          {subtitle && <p className="mt-0.5 text-xs text-garage-muted">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

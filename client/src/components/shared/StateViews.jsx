import React from 'react';
import { AlertCircle, RefreshCw, Inbox, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export function EmptyState({ icon: Icon = Inbox, title, description, actionLabel, onAction }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface/50 px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-elevated text-text-secondary">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="text-base font-semibold text-text-primary">{title}</h3>
      {description && <p className="mt-1.5 max-w-md text-sm text-text-secondary">{description}</p>}
      {actionLabel && onAction && (
        <Button className="mt-5" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function ErrorState({ title = 'Something went wrong', message, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-accent/30 bg-accent/5 px-6 py-10 text-center">
      <AlertCircle className="mb-2.5 h-8 w-8 text-accent" />
      <h3 className="text-base font-semibold text-text-primary">{title}</h3>
      {message && <p className="mt-1.5 max-w-lg text-sm text-text-secondary">{message}</p>}
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          <RefreshCw className="h-3.5 w-3.5" /> Try Again
        </Button>
      )}
    </div>
  );
}

export function PageHeader({ title, description, badge, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl font-bold tracking-tight text-text-primary sm:text-[26px]">
            {title}
          </h1>
          {badge}
        </div>
        {description && <p className="mt-1 text-sm text-text-secondary">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function ConfigBanner({ missing = [], compact = false }) {
  if (!missing.length) return null;
  return (
    <div
      className={`rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-200 ${
        compact ? 'px-3.5 py-2.5 text-xs' : 'p-4 text-sm'
      }`}
      role="status"
    >
      <div className="flex items-start gap-2.5">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
        <div>
          <p className="font-medium text-amber-300">Configuration required</p>
          <p className="mt-0.5 text-amber-100/80">
            Configure {missing.join(', ')} in your environment files (see <code className="font-mono">.env.example</code> and <code className="font-mono">docs/SETUP.md</code>). No mock data or fake AI responses are substituted.
          </p>
        </div>
      </div>
    </div>
  );
}

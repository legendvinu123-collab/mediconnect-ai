import * as React from 'react';
import { Inbox } from 'lucide-react';
import { cn } from '../lib/cn';
import { getPortalTheme, type PortalTheme } from '../lib/theme';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  portal?: PortalTheme;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  portal = 'patient',
  className,
}: EmptyStateProps) {
  const theme = getPortalTheme(portal);

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-10 text-center',
        className,
      )}
    >
      <div
        className={cn(
          'mb-3 flex h-12 w-12 items-center justify-center rounded-full',
          theme.iconBg,
          theme.iconText,
        )}
        aria-hidden="true"
      >
        {icon ?? <Inbox className="h-6 w-6" />}
      </div>
      <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
      {description && (
        <p className="mt-1 max-w-sm text-sm text-slate-500 leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

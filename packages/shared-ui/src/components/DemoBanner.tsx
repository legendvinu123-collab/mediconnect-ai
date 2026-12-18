import * as React from 'react';
import { FlaskConical } from 'lucide-react';
import { cn } from '../lib/cn';
import type { PortalTheme } from '../lib/theme';

export interface DemoBannerProps {
  title?: string;
  description?: string;
  portal?: PortalTheme;
  action?: React.ReactNode;
  compact?: boolean;
  className?: string;
}

export function DemoBanner({
  title = 'Demonstration Data Active',
  description = 'Supabase environment variables are not configured or no live records exist yet. Sample data is shown for preview only.',
  action,
  compact = false,
  className,
}: DemoBannerProps) {
  return (
    <div
      role="status"
      className={cn(
        'rounded-xl border border-amber-200 bg-amber-50/90 text-amber-950',
        compact ? 'px-3.5 py-2.5' : 'px-4 py-3.5',
        className,
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
            <FlaskConical className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-sm font-semibold text-amber-900">{title}</p>
              <span className="inline-flex items-center rounded-full bg-amber-200/70 px-2 py-0.5 text-[11px] font-medium text-amber-900">
                Demo Mode
              </span>
            </div>
            {description && (
              <p className="mt-0.5 text-xs sm:text-sm text-amber-800 leading-relaxed">
                {description}
              </p>
            )}
          </div>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </div>
  );
}

import * as React from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { cn } from '../lib/cn';
import { getPortalTheme, type PortalTheme } from '../lib/theme';
import { Card } from './Card';

export interface StatCardProps {
  label: string;
  value: string | number;
  icon?: React.ReactNode;
  trend?: string;
  trendDirection?: 'up' | 'down' | 'neutral';
  subtitle?: string;
  portal?: PortalTheme;
  isDemo?: boolean;
  className?: string;
}

export function StatCard({
  label,
  value,
  icon,
  trend,
  trendDirection = 'neutral',
  subtitle,
  portal = 'patient',
  isDemo = false,
  className,
}: StatCardProps) {
  const theme = getPortalTheme(portal);

  return (
    <Card className={cn('p-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="text-sm font-medium text-slate-500 truncate">{label}</p>
            {isDemo && (
              <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
                Demo
              </span>
            )}
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            {value}
          </p>
        </div>
        {icon && (
          <div
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
              theme.iconBg,
              theme.iconText,
            )}
            aria-hidden="true"
          >
            {icon}
          </div>
        )}
      </div>
      {(trend || subtitle) && (
        <div className="mt-3 flex items-center gap-2 text-xs">
          {trend && (
            <span
              className={cn(
                'inline-flex items-center gap-1 font-medium',
                trendDirection === 'up' && 'text-emerald-600',
                trendDirection === 'down' && 'text-red-600',
                trendDirection === 'neutral' && 'text-slate-600',
              )}
            >
              {trendDirection === 'up' && (
                <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {trendDirection === 'down' && (
                <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {trend}
            </span>
          )}
          {subtitle && <span className="text-slate-500 truncate">{subtitle}</span>}
        </div>
      )}
    </Card>
  );
}

import * as React from 'react';
import { cn } from '../lib/cn';
import { getPortalTheme, type PortalTheme } from '../lib/theme';

export type BadgeVariant =
  | 'default'
  | 'primary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'purple'
  | 'outline';

export type BadgeSize = 'sm' | 'md';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
  portal?: PortalTheme;
  dot?: boolean;
}

const DOT_COLORS: Record<BadgeVariant, string> = {
  default: 'bg-slate-500',
  primary: 'bg-current',
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  danger: 'bg-red-500',
  info: 'bg-blue-500',
  purple: 'bg-purple-500',
  outline: 'bg-slate-500',
};

export function Badge({
  variant = 'default',
  size = 'md',
  portal = 'patient',
  dot = false,
  className,
  children,
  ...props
}: BadgeProps) {
  const theme = getPortalTheme(portal);

  const variantClasses: Record<BadgeVariant, string> = {
    default: 'bg-slate-100 text-slate-700 border-slate-200',
    primary: cn(theme.badgeBg, theme.badgeText, theme.softBorder),
    success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    warning: 'bg-amber-50 text-amber-800 border-amber-200',
    danger: 'bg-red-50 text-red-700 border-red-200',
    info: 'bg-blue-50 text-blue-700 border-blue-200',
    purple: 'bg-purple-50 text-purple-800 border-purple-200',
    outline: 'bg-white text-slate-700 border-slate-300',
  };

  const sizeClasses: Record<BadgeSize, string> = {
    sm: 'text-[11px] px-2 py-0.5 gap-1',
    md: 'text-xs px-2.5 py-0.5 gap-1.5',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center font-medium rounded-full border leading-tight whitespace-nowrap',
        sizeClasses[size],
        variantClasses[variant],
        className,
      )}
      {...props}
    >
      {dot && (
        <span
          className={cn('h-1.5 w-1.5 rounded-full shrink-0', DOT_COLORS[variant])}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}

const STATUS_MAP: Record<string, { label: string; variant: BadgeVariant }> = {
  // Doctor verification statuses
  draft: { label: 'Draft', variant: 'default' },
  pending: { label: 'Pending', variant: 'warning' },
  under_review: { label: 'Under Review', variant: 'info' },
  additional_info_required: { label: 'Additional Info Required', variant: 'warning' },
  approved: { label: 'Approved', variant: 'success' },
  rejected: { label: 'Rejected', variant: 'danger' },
  suspended: { label: 'Suspended', variant: 'danger' },

  // Appointment statuses
  scheduled: { label: 'Scheduled', variant: 'info' },
  confirmed: { label: 'Confirmed', variant: 'success' },
  completed: { label: 'Completed', variant: 'default' },
  cancelled: { label: 'Cancelled', variant: 'danger' },

  // User roles
  patient: { label: 'Patient', variant: 'info' },
  doctor: { label: 'Doctor', variant: 'success' },
  admin: { label: 'Admin', variant: 'purple' },
  super_admin: { label: 'Super Admin', variant: 'purple' },

  // Generic system/record statuses
  active: { label: 'Active', variant: 'success' },
  inactive: { label: 'Inactive', variant: 'default' },
  online: { label: 'Online', variant: 'success' },
  offline: { label: 'Offline', variant: 'danger' },
  configured: { label: 'Configured', variant: 'success' },
  unconfigured: { label: 'Unconfigured', variant: 'warning' },
};

export interface StatusBadgeProps extends Omit<BadgeProps, 'variant'> {
  status: string;
  label?: string;
}

export function StatusBadge({
  status,
  label,
  dot = true,
  ...props
}: StatusBadgeProps) {
  const key = status.toLowerCase().trim();
  const mapped = STATUS_MAP[key] ?? {
    label: status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    variant: 'default' as BadgeVariant,
  };

  return (
    <Badge variant={mapped.variant} dot={dot} {...props}>
      {label ?? mapped.label}
    </Badge>
  );
}

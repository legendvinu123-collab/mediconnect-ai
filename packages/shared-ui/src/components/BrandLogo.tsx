import * as React from 'react';
import { HeartPulse } from 'lucide-react';
import { cn } from '../lib/cn';
import { getPortalTheme, type PortalTheme } from '../lib/theme';

export interface BrandLogoProps {
  portal?: PortalTheme;
  showPortalBadge?: boolean;
  size?: 'sm' | 'md' | 'lg';
  href?: string;
  dark?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: {
    box: 'h-8 w-8 rounded-lg',
    icon: 'h-4 w-4',
    title: 'text-base',
    badge: 'text-[10px] px-1.5 py-0.5',
  },
  md: {
    box: 'h-9 w-9 rounded-xl',
    icon: 'h-5 w-5',
    title: 'text-lg',
    badge: 'text-xs px-2 py-0.5',
  },
  lg: {
    box: 'h-11 w-11 rounded-xl',
    icon: 'h-6 w-6',
    title: 'text-xl',
    badge: 'text-xs px-2.5 py-0.5',
  },
};

export function BrandLogo({
  portal = 'patient',
  showPortalBadge = true,
  size = 'md',
  href,
  dark = false,
  className,
}: BrandLogoProps) {
  const theme = getPortalTheme(portal);
  const s = SIZE_MAP[size];

  const content = (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <span
        className={cn(
          'inline-flex items-center justify-center text-white shadow-sm shrink-0',
          theme.primaryBg,
          s.box,
        )}
      >
        <HeartPulse className={s.icon} aria-hidden="true" />
      </span>
      <span className="flex items-center gap-2 flex-wrap">
        <span
          className={cn(
            'font-bold tracking-tight leading-none',
            s.title,
            dark ? 'text-white' : 'text-slate-900',
          )}
        >
          MediConnect{' '}
          <span className={dark ? 'text-purple-300' : theme.primaryText}>AI</span>
        </span>
        {showPortalBadge && (
          <span
            className={cn(
              'inline-flex items-center rounded-full font-medium leading-none',
              s.badge,
              dark
                ? 'bg-white/10 text-slate-100 border border-white/15'
                : cn(theme.badgeBg, theme.badgeText),
            )}
          >
            {theme.label}
          </span>
        )}
      </span>
    </span>
  );

  if (href) {
    return (
      <a
        href={href}
        className="inline-flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-400 rounded-lg"
      >
        {content}
      </a>
    );
  }

  return content;
}

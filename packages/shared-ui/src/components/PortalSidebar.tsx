'use client';

import * as React from 'react';
import { LogOut, Menu, X } from 'lucide-react';
import { cn } from '../lib/cn';
import { getPortalTheme, type PortalTheme } from '../lib/theme';
import { BrandLogo } from './BrandLogo';
import { Button } from './Button';

export interface SidebarItem {
  label: string;
  href: string;
  icon?: React.ReactNode;
  active?: boolean;
  badge?: string | number;
}

export interface PortalSidebarProps {
  portal?: PortalTheme;
  brandHref?: string;
  items: SidebarItem[];
  footer?: React.ReactNode;
  user?: {
    name: string;
    subtitle?: string;
  } | null;
  onSignOut?: () => void;
  className?: string;
}

export function PortalSidebar({
  portal = 'doctor',
  brandHref = '/',
  items,
  footer,
  user,
  onSignOut,
  className,
}: PortalSidebarProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const theme = getPortalTheme(portal);
  const isDark = portal === 'admin';

  const sidebarContent = (
    <div
      className={cn(
        'flex h-full flex-col justify-between',
        isDark
          ? 'bg-slate-950 text-slate-100 border-r border-purple-900/40'
          : 'bg-white text-slate-900 border-r border-slate-200',
      )}
    >
      <div>
        <div
          className={cn(
            'flex h-16 items-center justify-between px-4 border-b',
            isDark ? 'border-purple-900/40' : 'border-slate-200',
          )}
        >
          <BrandLogo
            portal={portal}
            href={brandHref}
            size="sm"
            dark={isDark}
          />
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar"
            className={cn(
              'lg:hidden rounded-lg p-1.5 cursor-pointer',
              isDark
                ? 'text-slate-300 hover:bg-white/10'
                : 'text-slate-500 hover:bg-slate-100',
            )}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Sidebar navigation" className="p-3 space-y-1">
          {items.map((item) => (
            <a
              key={item.href + item.label}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                'flex items-center justify-between gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                item.active
                  ? isDark
                    ? 'bg-purple-600/25 text-purple-100 border border-purple-500/30'
                    : cn(theme.activeNavBg, theme.activeNavText)
                  : isDark
                    ? 'text-slate-300 hover:bg-white/5 hover:text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
              )}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                {item.icon && (
                  <span className="shrink-0 inline-flex" aria-hidden="true">
                    {item.icon}
                  </span>
                )}
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge !== undefined && (
                <span
                  className={cn(
                    'rounded-full px-2 py-0.5 text-xs font-semibold shrink-0',
                    isDark
                      ? 'bg-purple-500/25 text-purple-200'
                      : 'bg-slate-100 text-slate-700',
                  )}
                >
                  {item.badge}
                </span>
              )}
            </a>
          ))}
        </nav>
      </div>

      <div
        className={cn(
          'p-4 border-t space-y-3',
          isDark ? 'border-purple-900/40' : 'border-slate-200',
        )}
      >
        {footer}
        {user && (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p
                className={cn(
                  'text-sm font-medium truncate',
                  isDark ? 'text-white' : 'text-slate-900',
                )}
              >
                {user.name}
              </p>
              {user.subtitle && (
                <p
                  className={cn(
                    'text-xs truncate',
                    isDark ? 'text-slate-400' : 'text-slate-500',
                  )}
                >
                  {user.subtitle}
                </p>
              )}
            </div>
            {onSignOut && (
              <Button
                variant={isDark ? 'ghost' : 'outline'}
                size="sm"
                portal={portal}
                onClick={onSignOut}
                aria-label="Sign out"
                className={isDark ? 'text-slate-300 hover:bg-white/10 hover:text-white' : ''}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile top bar trigger */}
      <div
        className={cn(
          'lg:hidden flex items-center justify-between h-14 px-4 border-b',
          isDark
            ? 'bg-slate-950 text-white border-purple-900/40'
            : 'bg-white text-slate-900 border-slate-200',
        )}
      >
        <BrandLogo portal={portal} href={brandHref} size="sm" dark={isDark} />
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open sidebar"
          className={cn(
            'rounded-lg p-2 cursor-pointer',
            isDark
              ? 'text-slate-200 hover:bg-white/10'
              : 'text-slate-600 hover:bg-slate-100',
          )}
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Desktop fixed/sticky sidebar */}
      <aside
        className={cn(
          'hidden lg:block w-64 shrink-0 min-h-screen sticky top-0 h-screen',
          className,
        )}
      >
        {sidebarContent}
      </aside>
    </>
  );
}

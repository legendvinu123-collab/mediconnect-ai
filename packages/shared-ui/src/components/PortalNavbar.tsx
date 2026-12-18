'use client';

import * as React from 'react';
import { LogOut, Menu, X } from 'lucide-react';
import { cn } from '../lib/cn';
import { getPortalTheme, type PortalTheme } from '../lib/theme';
import { BrandLogo } from './BrandLogo';
import { Button } from './Button';

export interface NavItem {
  label: string;
  href: string;
  active?: boolean;
  badge?: string;
}

export interface PortalUserSummary {
  name: string;
  email?: string;
  role?: string;
}

export interface PortalNavbarProps {
  portal?: PortalTheme;
  brandHref?: string;
  navLinks?: NavItem[];
  actions?: React.ReactNode;
  user?: PortalUserSummary | null;
  onSignOut?: () => void;
  sticky?: boolean;
  className?: string;
}

export function PortalNavbar({
  portal = 'patient',
  brandHref = '/',
  navLinks = [],
  actions,
  user,
  onSignOut,
  sticky = true,
  className,
}: PortalNavbarProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const theme = getPortalTheme(portal);

  return (
    <header
      className={cn(
        'w-full border-b border-slate-200 bg-white/95 backdrop-blur-sm z-40',
        sticky && 'sticky top-0',
        className,
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <BrandLogo portal={portal} href={brandHref} size="md" />

          {navLinks.length > 0 && (
            <nav
              aria-label="Primary navigation"
              className="hidden md:flex items-center gap-1"
            >
              {navLinks.map((item) => (
                <a
                  key={item.href + item.label}
                  href={item.href}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    item.active
                      ? cn(theme.softBg, theme.softText)
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                  )}
                >
                  {item.label}
                  {item.badge && (
                    <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                      {item.badge}
                    </span>
                  )}
                </a>
              ))}
            </nav>
          )}
        </div>

        <div className="hidden md:flex items-center gap-3">
          {actions}
          {user && (
            <div className="flex items-center gap-3 pl-2 border-l border-slate-200">
              <div className="text-right leading-tight">
                <p className="text-sm font-medium text-slate-900">{user.name}</p>
                {user.email && (
                  <p className="text-xs text-slate-500">{user.email}</p>
                )}
              </div>
              {onSignOut && (
                <Button
                  variant="outline"
                  size="sm"
                  portal={portal}
                  onClick={onSignOut}
                  leftIcon={<LogOut className="h-3.5 w-3.5" />}
                >
                  Sign Out
                </Button>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label="Toggle navigation menu"
          className="md:hidden inline-flex items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 cursor-pointer"
        >
          {mobileOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3">
          {navLinks.length > 0 && (
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              {navLinks.map((item) => (
                <a
                  key={item.href + item.label}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium',
                    item.active
                      ? cn(theme.softBg, theme.softText)
                      : 'text-slate-700 hover:bg-slate-100',
                  )}
                >
                  <span>{item.label}</span>
                  {item.badge && (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                      {item.badge}
                    </span>
                  )}
                </a>
              ))}
            </nav>
          )}

          {(actions || user) && (
            <div className="pt-3 border-t border-slate-200 flex flex-col gap-2">
              {actions}
              {user && (
                <div className="flex items-center justify-between pt-2">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{user.name}</p>
                    {user.email && (
                      <p className="text-xs text-slate-500">{user.email}</p>
                    )}
                  </div>
                  {onSignOut && (
                    <Button
                      variant="outline"
                      size="sm"
                      portal={portal}
                      onClick={onSignOut}
                      leftIcon={<LogOut className="h-3.5 w-3.5" />}
                    >
                      Sign Out
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </header>
  );
}

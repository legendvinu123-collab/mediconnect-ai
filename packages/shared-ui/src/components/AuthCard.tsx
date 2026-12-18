import * as React from 'react';
import { cn } from '../lib/cn';
import type { PortalTheme } from '../lib/theme';
import { BrandLogo } from './BrandLogo';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './Card';

export interface AuthCardProps {
  portal?: PortalTheme;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  notice?: React.ReactNode;
  brandHref?: string;
  maxWidth?: 'sm' | 'md' | 'lg';
  className?: string;
}

const MAX_WIDTH_MAP = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
};

const PORTAL_BG_MAP: Record<PortalTheme, string> = {
  patient: 'bg-gradient-to-b from-blue-50/80 to-slate-50',
  doctor: 'bg-gradient-to-b from-emerald-50/60 to-slate-50',
  admin: 'bg-gradient-to-b from-slate-950 via-purple-950/95 to-slate-900',
};

export function AuthCard({
  portal = 'patient',
  title,
  subtitle,
  children,
  footer,
  notice,
  brandHref = '/',
  maxWidth = 'md',
  className,
}: AuthCardProps) {
  const isAdmin = portal === 'admin';

  return (
    <div
      className={cn(
        'min-h-screen w-full flex flex-col items-center justify-center px-4 py-10',
        PORTAL_BG_MAP[portal],
        className,
      )}
    >
      <div className={cn('w-full space-y-6', MAX_WIDTH_MAP[maxWidth])}>
        <div className="flex justify-center">
          <BrandLogo
            portal={portal}
            href={brandHref}
            size="lg"
            dark={isAdmin}
          />
        </div>

        {notice && <div>{notice}</div>}

        <Card className="shadow-md border-slate-200/90">
          <CardHeader className="text-center pb-4">
            <CardTitle className="text-xl">{title}</CardTitle>
            {subtitle && <CardDescription>{subtitle}</CardDescription>}
          </CardHeader>
          <CardContent className="space-y-4">{children}</CardContent>
        </Card>

        {footer && (
          <div
            className={cn(
              'text-center text-sm',
              isAdmin ? 'text-slate-300' : 'text-slate-600',
            )}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

'use client';

import * as React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  BarChart3,
  FileCheck2,
  LayoutDashboard,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  Badge,
  Button,
  PortalSidebar,
  type SidebarItem,
} from '@mediconnect/shared-ui';
import { isSupabaseConfigured } from '@mediconnect/shared-utils';
import { createBrowserSupabaseClient, signOut } from '@mediconnect/supabase';

export interface AdminShellProps {
  title: string;
  subtitle?: string;
  pendingCount?: number;
  adminUser?: {
    name: string;
    subtitle?: string;
  } | null;
  isDemoMode?: boolean;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}

export function AdminShell({
  title,
  subtitle,
  pendingCount = 0,
  adminUser,
  isDemoMode = false,
  headerActions,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = React.useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      if (isSupabaseConfigured()) {
        const client = createBrowserSupabaseClient();
        await signOut(client);
      }
      router.push('/login');
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  const navItems: SidebarItem[] = [
    {
      label: 'Overview',
      href: '/dashboard',
      icon: <LayoutDashboard className="h-4 w-4" />,
      active: pathname === '/dashboard',
    },
    {
      label: 'Doctor Applications',
      href: '/applications',
      icon: <FileCheck2 className="h-4 w-4" />,
      active: pathname === '/applications',
      badge: pendingCount > 0 ? pendingCount : undefined,
    },
    {
      label: 'Users',
      href: '/dashboard#users',
      icon: <Users className="h-4 w-4" />,
    },
    {
      label: 'Analytics',
      href: '/dashboard#analytics',
      icon: <BarChart3 className="h-4 w-4" />,
    },
    {
      label: 'System Monitoring',
      href: '/dashboard#monitoring',
      icon: <Activity className="h-4 w-4" />,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      <PortalSidebar
        portal="admin"
        brandHref="/dashboard"
        items={navItems}
          user={
          adminUser ?? {
            name: isDemoMode ? 'Demo Super Admin' : 'Super Admin Session',
            subtitle: isDemoMode ? 'Read-Only Preview Mode' : 'Role: super_admin',
          }
        }
        onSignOut={handleSignOut}
        footer={
          <div className="rounded-lg bg-purple-950/70 border border-purple-800/50 px-3 py-2.5 text-xs text-purple-200 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-purple-400 shrink-0" />
            <span className="truncate">
              {isDemoMode ? 'Demo Preview (No Live Auth)' : 'Super Admin RBAC Enforced'}
            </span>
          </div>
        }
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl font-bold tracking-tight text-slate-900">
                  {title}
                </h1>
                <Badge variant="purple" size="sm" dot>
                  Admin Portal
                </Badge>
                {isDemoMode && (
                  <Badge variant="warning" size="sm">
                    Demonstration Data
                  </Badge>
                )}
              </div>
              {subtitle && (
                <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p>
              )}
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              {headerActions}
              <Button
                variant="outline"
                size="sm"
                portal="admin"
                loading={signingOut}
                onClick={handleSignOut}
              >
                Sign Out
              </Button>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {children}
        </main>
      </div>
    </div>
  );
}

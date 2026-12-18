'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  ArrowRight,
  CalendarCheck2,
  Database,
  FileClock,
  HardDrive,
  Lock,
  Radio,
  RefreshCw,
  ShieldCheck,
  Stethoscope,
  Users,
} from 'lucide-react';
import type { AuditLog, Profile, UserRole } from '@mediconnect/shared-types';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DemoBanner,
  Select,
  StatCard,
  StatusBadge,
} from '@mediconnect/shared-ui';
import {
  formatDateTime,
  formatRelativeTime,
  getPublicSupabaseConfig,
  getUserRoleLabel,
  isSupabaseConfigured,
} from '@mediconnect/shared-utils';
import {
  createBrowserSupabaseClient,
  getCurrentProfile,
  isSuperAdminRole,
  listAuditLogs,
  listDoctorApplications,
  signOut,
} from '@mediconnect/supabase';
import { AdminShell } from '@/components/AdminShell';
import {
  DEMO_ADMIN_METRICS,
  DEMO_ANALYTICS_BREAKDOWN,
  DEMO_AUDIT_LOGS,
  DEMO_USERS,
  type AdminMetrics,
} from '@/lib/demo-data';

type ServiceReadiness = 'online' | 'configured' | 'unconfigured';

interface MonitoringSnapshot {
  checkedAt: string;
  latencyMs: number | null;
  supabaseStatus: ServiceReadiness;
  authStatus: ServiceReadiness;
  storageStatus: ServiceReadiness;
  realtimeStatus: ServiceReadiness;
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const configured = isSupabaseConfigured();
  const publicConfig = getPublicSupabaseConfig();

  const [loading, setLoading] = React.useState(true);
  const [adminProfile, setAdminProfile] = React.useState<Profile | null>(null);
  const [authRequired, setAuthRequired] = React.useState(false);
  const [isDemoMode, setIsDemoMode] = React.useState(!configured);

  const [metrics, setMetrics] = React.useState<AdminMetrics>(DEMO_ADMIN_METRICS);
  const [auditLogs, setAuditLogs] = React.useState<AuditLog[]>(DEMO_AUDIT_LOGS);
  const [users, setUsers] = React.useState<Profile[]>(DEMO_USERS);
  const [roleFilter, setRoleFilter] = React.useState<'all' | UserRole>('all');
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [checkingHealth, setCheckingHealth] = React.useState(false);
  const [monitoring, setMonitoring] = React.useState<MonitoringSnapshot>({
    checkedAt: new Date().toISOString(),
    latencyMs: null,
    supabaseStatus: configured ? 'configured' : 'unconfigured',
    authStatus: configured ? 'configured' : 'unconfigured',
    storageStatus: configured ? 'configured' : 'unconfigured',
    realtimeStatus: configured ? 'configured' : 'unconfigured',
  });

  const loadDashboardData = React.useCallback(async () => {
    setLoading(true);
    setLoadError(null);

    if (!configured) {
      setIsDemoMode(true);
      setAuthRequired(false);
      setMetrics(DEMO_ADMIN_METRICS);
      setAuditLogs(DEMO_AUDIT_LOGS);
      setUsers(DEMO_USERS);
      setLoading(false);
      return;
    }

    try {
      const client = createBrowserSupabaseClient();
      if (!client) {
        setIsDemoMode(true);
        setAuthRequired(false);
        setLoading(false);
        return;
      }

      const profileRes = await getCurrentProfile(client);

      if (profileRes.error || !profileRes.data) {
        setAuthRequired(true);
        setIsDemoMode(true);
        setAdminProfile(null);
        setLoading(false);
        return;
      }

      if (!isSuperAdminRole(profileRes.data.role)) {
        await signOut(client);
        router.replace('/access-denied');
        return;
      }

      const sessionVerify = await fetch('/api/admin/session', {
        method: 'GET',
        cache: 'no-store',
      });
      if (!sessionVerify.ok) {
        await signOut(client);
        router.replace('/access-denied');
        return;
      }

      setAdminProfile(profileRes.data);
      setAuthRequired(false);
      setIsDemoMode(false);

      const started = performance.now();
      const [appsRes, logsRes, profilesRes, patientsCount, doctorsCount, apptsCount] =
        await Promise.all([
          listDoctorApplications(client),
          listAuditLogs(client, 10),
          client
            .from('profiles')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(20),
          client.from('patients').select('id', { count: 'exact', head: true }),
          client
            .from('doctors')
            .select('id', { count: 'exact', head: true })
            .eq('verification_status', 'approved'),
          client
            .from('appointments')
            .select('id', { count: 'exact', head: true })
            .in('status', ['scheduled', 'confirmed']),
        ]);

      const latencyMs = Math.round(performance.now() - started);

      const pendingCount = (appsRes.data ?? []).filter(
        (app) => app.status === 'pending' || app.status === 'under_review',
      ).length;

      setMetrics({
        totalPatients: patientsCount.count ?? 0,
        verifiedDoctors: doctorsCount.count ?? 0,
        pendingApplications: pendingCount,
        activeAppointments: apptsCount.count ?? 0,
      });

      setAuditLogs(logsRes.data ?? []);
      setUsers((profilesRes.data as Profile[] | null) ?? []);

      setMonitoring({
        checkedAt: new Date().toISOString(),
        latencyMs,
        supabaseStatus: 'online',
        authStatus: 'online',
        storageStatus: 'online',
        realtimeStatus: 'online',
      });
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Failed to load live admin metrics.',
      );
    } finally {
      setLoading(false);
    }
  }, [configured]);

  React.useEffect(() => {
    void loadDashboardData();
  }, [loadDashboardData]);

  const handleHealthCheck = async () => {
    setCheckingHealth(true);
    const started = performance.now();
    try {
      if (!configured) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        setMonitoring({
          checkedAt: new Date().toISOString(),
          latencyMs: null,
          supabaseStatus: 'unconfigured',
          authStatus: 'unconfigured',
          storageStatus: 'unconfigured',
          realtimeStatus: 'unconfigured',
        });
        return;
      }

      const client = createBrowserSupabaseClient();
      const { error } = await (client
        ?.from('profiles')
        .select('id', { count: 'exact', head: true }) ??
        Promise.resolve({ error: new Error('Unconfigured') }));
      const latencyMs = Math.round(performance.now() - started);

      setMonitoring({
        checkedAt: new Date().toISOString(),
        latencyMs,
        supabaseStatus: error ? 'configured' : 'online',
        authStatus: error ? 'configured' : 'online',
        storageStatus: error ? 'configured' : 'online',
        realtimeStatus: error ? 'configured' : 'online',
      });
    } finally {
      setCheckingHealth(false);
    }
  };

  const filteredUsers =
    roleFilter === 'all' ? users : users.filter((u) => u.role === roleFilter);

  return (
    <AdminShell
      title="Admin Operations Overview"
      subtitle="Monitor platform health, doctor credentialing, user roles, and audit activity."
      pendingCount={metrics.pendingApplications}
      isDemoMode={isDemoMode}
      adminUser={
        adminProfile
          ? { name: adminProfile.full_name, subtitle: adminProfile.email }
          : undefined
      }
      headerActions={
        <Link href="/applications">
          <Button
            variant="primary"
            size="sm"
            portal="admin"
            rightIcon={<ArrowRight className="h-4 w-4" />}
          >
            Review Applications
          </Button>
        </Link>
      }
    >
      {!configured && (
        <DemoBanner
          portal="admin"
          title="Demonstration Data Mode Active"
          description="Supabase environment variables are not configured. Metrics, audit logs, and user lists below display clearly labeled demonstration data."
          action={
            <Link href="/login">
              <Button variant="outline" size="sm" portal="admin">
                View Auth Notice
              </Button>
            </Link>
          }
        />
      )}

      {configured && authRequired && (
        <Alert variant="warning" title="Administrator Sign-In Required">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p>
              Supabase is configured, but no verified administrator session is
              active. Sign in with an <code className="font-mono text-xs">admin</code>{' '}
              account to view live database records.
            </p>
            <Link href="/login">
              <Button variant="primary" size="sm" portal="admin">
                Go to Admin Login
              </Button>
            </Link>
          </div>
        </Alert>
      )}

      {loadError && (
        <Alert variant="error" title="Data Sync Issue">
          {loadError}
        </Alert>
      )}

      {/* Analytics Stat Cards */}
      <section aria-label="Platform key metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          portal="admin"
          label="Total Patients"
          value={loading ? '—' : metrics.totalPatients.toLocaleString()}
          icon={<Users className="h-5 w-5" />}
          trend={isDemoMode ? '+12.4% (demo)' : 'Registered'}
          trendDirection="up"
          subtitle="Active patient profiles"
          isDemo={isDemoMode}
        />
        <StatCard
          portal="admin"
          label="Verified Doctors"
          value={loading ? '—' : metrics.verifiedDoctors.toLocaleString()}
          icon={<Stethoscope className="h-5 w-5" />}
          trend={isDemoMode ? '+4 this week (demo)' : 'Approved'}
          trendDirection="up"
          subtitle="Accepting consultations"
          isDemo={isDemoMode}
        />
        <StatCard
          portal="admin"
          label="Pending Applications"
          value={loading ? '—' : metrics.pendingApplications.toLocaleString()}
          icon={<FileClock className="h-5 w-5" />}
          trend="Requires review"
          trendDirection="neutral"
          subtitle="Pending & under review"
          isDemo={isDemoMode}
        />
        <StatCard
          portal="admin"
          label="Active Appointments"
          value={loading ? '—' : metrics.activeAppointments.toLocaleString()}
          icon={<CalendarCheck2 className="h-5 w-5" />}
          trend={isDemoMode ? '98.2% completion (demo)' : 'Scheduled & confirmed'}
          trendDirection="up"
          subtitle="Across all clinics"
          isDemo={isDemoMode}
        />
      </section>

      {/* System Monitoring + Analytics Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card id="monitoring" className="lg:col-span-7">
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-purple-700" />
                System Monitoring
              </CardTitle>
              <CardDescription>
                Live readiness indicators for Supabase Core, Auth, Private Storage, and Realtime.
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              portal="admin"
              loading={checkingHealth}
              onClick={handleHealthCheck}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Run Check
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Database className="h-4 w-4 text-purple-700" />
                  <div>
                    <p className="text-sm font-medium text-slate-900">Supabase DB</p>
                    <p className="text-xs text-slate-500">
                      {publicConfig.url ? 'Endpoint configured' : 'Env vars missing'}
                    </p>
                  </div>
                </div>
                <StatusBadge status={monitoring.supabaseStatus} />
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Lock className="h-4 w-4 text-purple-700" />
                  <div>
                    <p className="text-sm font-medium text-slate-900">Supabase Auth</p>
                    <p className="text-xs text-slate-500">Admin RBAC verification</p>
                  </div>
                </div>
                <StatusBadge status={monitoring.authStatus} />
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <HardDrive className="h-4 w-4 text-purple-700" />
                  <div>
                    <p className="text-sm font-medium text-slate-900">Private Storage</p>
                    <p className="text-xs text-slate-500">Bucket: doctor-documents</p>
                  </div>
                </div>
                <StatusBadge status={monitoring.storageStatus} />
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Radio className="h-4 w-4 text-purple-700" />
                  <div>
                    <p className="text-sm font-medium text-slate-900">Realtime Engine</p>
                    <p className="text-xs text-slate-500">Audit & status streams</p>
                  </div>
                </div>
                <StatusBadge status={monitoring.realtimeStatus} />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-1 border-t border-slate-100">
              <span>
                Last verified: {formatDateTime(monitoring.checkedAt)}
              </span>
              <span>
                {monitoring.latencyMs !== null
                  ? `Query latency: ${monitoring.latencyMs} ms`
                  : 'Local configuration check (no live DB)'}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card id="analytics" className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Specialty Distribution</CardTitle>
              {isDemoMode && (
                <Badge variant="warning" size="sm">
                  Demo
                </Badge>
              )}
            </div>
            <CardDescription>
              Verified physician coverage across primary care and specialties.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3.5">
            {DEMO_ANALYTICS_BREAKDOWN.map((item) => (
              <div key={item.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span className="text-slate-700">{item.label}</span>
                  <span className="text-slate-500">
                    {item.doctors} doctors ({item.share})
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-purple-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-purple-700 to-violet-500"
                    style={{ width: item.share }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Recent Audit Logs */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-purple-700" />
                Recent Audit Logs
              </CardTitle>
              {isDemoMode && (
                <Badge variant="warning" size="sm">
                  Demonstration Data
                </Badge>
              )}
            </div>
            <CardDescription>
              Immutable trail of administrative reviews, document uploads, and access events.
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            portal="admin"
            onClick={() => void loadDashboardData()}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Refresh Logs
          </Button>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 pr-4 font-semibold">Action</th>
                  <th className="py-2.5 pr-4 font-semibold">Actor Role</th>
                  <th className="py-2.5 pr-4 font-semibold">Entity</th>
                  <th className="py-2.5 pr-4 font-semibold">Details</th>
                  <th className="py-2.5 font-semibold text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-purple-50/30 transition-colors">
                    <td className="py-3 pr-4 font-mono text-xs font-medium text-purple-900">
                      {log.action}
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={log.actor_role ?? 'admin'} />
                    </td>
                    <td className="py-3 pr-4 text-slate-600">
                      <span className="font-medium text-slate-800">{log.entity_type}</span>
                      {log.entity_id && (
                        <span className="ml-1.5 text-xs text-slate-400 font-mono">
                          {log.entity_id.slice(0, 12)}
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-600 max-w-xs truncate">
                      {log.details ? JSON.stringify(log.details) : '—'}
                    </td>
                    <td className="py-3 text-right text-xs text-slate-500 whitespace-nowrap">
                      {formatRelativeTime(log.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Users Directory */}
      <Card id="users">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <CardTitle>Platform Users</CardTitle>
              {isDemoMode && (
                <Badge variant="warning" size="sm">
                  Demonstration Data
                </Badge>
              )}
            </div>
            <CardDescription>
              Directory of patient, doctor, and administrator accounts across MediConnect AI.
            </CardDescription>
          </div>
          <div className="w-full sm:w-48">
            <Select
              aria-label="Filter users by role"
              portal="admin"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
              options={[
                { value: 'all', label: 'All Roles' },
                { value: 'admin', label: 'Administrators' },
                { value: 'doctor', label: 'Doctors' },
                { value: 'patient', label: 'Patients' },
              ]}
            />
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 pr-4 font-semibold">Name</th>
                  <th className="py-2.5 pr-4 font-semibold">Email</th>
                  <th className="py-2.5 pr-4 font-semibold">Role</th>
                  <th className="py-2.5 font-semibold text-right">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((user) => (
                  <tr key={user.id} className="hover:bg-purple-50/30 transition-colors">
                    <td className="py-3 pr-4 font-medium text-slate-900">
                      {user.full_name}
                    </td>
                    <td className="py-3 pr-4 text-slate-600">{user.email}</td>
                    <td className="py-3 pr-4">
                      <StatusBadge
                        status={user.role}
                        label={getUserRoleLabel(user.role)}
                      />
                    </td>
                    <td className="py-3 text-right text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(user.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </AdminShell>
  );
}

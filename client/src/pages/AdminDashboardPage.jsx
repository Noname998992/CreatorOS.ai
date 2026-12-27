import React, { useEffect, useState, useCallback } from 'react';
import {
  ShieldCheck,
  Users,
  Sparkles,
  FolderKanban,
  Activity,
  Search,
  Ban,
  CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader, ErrorState } from '@/components/shared/StateViews';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge, Skeleton } from '@/components/ui/Badge';
import { Input } from '@/components/ui/FormControls';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { api } from '@/services/api';
import { formatShortDate, formatRelative } from '@/utils/formatters';

export function AdminDashboardPage() {
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusTarget, setStatusTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ovRes, uRes] = await Promise.all([api.getAdminOverview(), api.listAdminUsers()]);
      setOverview(ovRes.data);
      setUsers(uRes.data || []);
    } catch (err) {
      setError(err.message || 'Could not load admin dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggleStatus = async () => {
    if (!statusTarget) return;
    const nextStatus = statusTarget.status === 'disabled' ? 'active' : 'disabled';
    try {
      await api.updateAdminUserStatus(statusTarget.uid, {
        status: nextStatus,
        reason: `Updated by admin from dashboard`,
      });
      setUsers((prev) =>
        prev.map((u) => (u.uid === statusTarget.uid ? { ...u, status: nextStatus } : u))
      );
      toast.success(`User account ${nextStatus === 'disabled' ? 'disabled' : 'enabled'}.`);
    } catch (err) {
      toast.error(err.message || 'Status update failed.');
    } finally {
      setStatusTarget(null);
    }
  };

  const m = overview?.metrics || {};
  const health = overview?.systemHealth || {};
  const filteredUsers = users.filter((u) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      u.email?.toLowerCase().includes(q) ||
      u.displayName?.toLowerCase().includes(q) ||
      u.uid?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6 animate-fade-in">
      <PageHeader
        title="Admin Dashboard"
        description="Single designated administrator console — server-side verified via Firebase custom claims."
        badge={<Badge variant="default"><ShieldCheck className="h-3 w-3" /> Restricted</Badge>}
      />

      {error && <ErrorState message={error} onRetry={load} />}

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total Users', value: m.totalUsers ?? 0, icon: Users },
          { label: 'Active Users', value: m.activeUsers ?? 0, icon: CheckCircle2 },
          { label: 'AI Generations', value: m.totalGenerations ?? 0, icon: Sparkles },
          { label: 'Total Projects', value: m.totalProjects ?? 0, icon: FolderKanban },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <Card key={k.label}>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-wider text-text-muted">{k.label}</span>
                  <Icon className="h-4 w-4 text-accent" />
                </div>
                {loading ? <Skeleton className="mt-3 h-8 w-16" /> : (
                  <p className="mt-2 font-display text-3xl font-bold text-text-primary">{k.value}</p>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* System Health */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Activity className="h-4 w-4 text-accent" /> System Health
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-5 text-sm">
          <div className="rounded-lg border border-border bg-surface p-3">
            <p className="text-xs text-text-muted">Auth / DB Mode</p>
            <p className="mt-1 font-semibold uppercase text-accent">{health.authMode || 'local'}</p>
          </div>
          <div className="rounded-lg border border-border bg-surface p-3">
            <p className="text-xs text-text-muted">Firebase Admin</p>
            <p className="mt-1 font-semibold">{health.firebase?.configured ? 'Configured' : 'Standby'}</p>
          </div>
          <div className="rounded-lg border border-border bg-surface p-3">
            <p className="text-xs text-text-muted">Gemini API</p>
            <p className="mt-1 font-semibold">{health.gemini?.configured ? health.gemini.model : 'Missing Key'}</p>
          </div>
          <div className="rounded-lg border border-border bg-surface p-3">
            <p className="text-xs text-text-muted">Server Uptime</p>
            <p className="mt-1 font-semibold">{health.uptimeSeconds ?? 0}s</p>
          </div>
          <div className="rounded-lg border border-border bg-surface p-3">
            <p className="text-xs text-text-muted">Process Memory</p>
            <p className="mt-1 font-semibold">{health.memoryMb ?? 0} MB</p>
          </div>
        </CardContent>
      </Card>

      {/* User Management */}
      <Card>
        <CardHeader className="flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle>User Management</CardTitle>
            <CardDescription>Only legitimate administrative metadata is exposed (no private conversations).</CardDescription>
          </div>
          <div className="relative sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
            <Input placeholder="Search users..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 h-9" />
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-text-muted">
                <th className="pb-2.5 pr-4">Creator</th>
                <th className="pb-2.5 pr-4">Role</th>
                <th className="pb-2.5 pr-4">Status</th>
                <th className="pb-2.5 pr-4">Joined</th>
                <th className="pb-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {filteredUsers.map((u) => (
                <tr key={u.uid} className="hover:bg-surface/60">
                  <td className="py-3 pr-4">
                    <p className="font-medium text-text-primary">{u.displayName || 'Creator'}</p>
                    <p className="text-xs text-text-muted">{u.email}</p>
                  </td>
                  <td className="py-3 pr-4">
                    <Badge variant={u.role === 'admin' ? 'default' : 'neutral'}>{u.role}</Badge>
                  </td>
                  <td className="py-3 pr-4">
                    <Badge variant={u.status === 'disabled' ? 'danger' : 'success'}>{u.status}</Badge>
                  </td>
                  <td className="py-3 pr-4 text-xs text-text-muted">{formatShortDate(u.createdAt)}</td>
                  <td className="py-3 text-right">
                    {u.role !== 'admin' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setStatusTarget(u)}
                      >
                        <Ban className="h-3.5 w-3.5" />
                        {u.status === 'disabled' ? 'Enable' : 'Disable'}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Admin Audit Log */}
      <Card>
        <CardHeader><CardTitle className="text-base">Recent Administrative Logs</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-xs">
          {!overview?.recentAdminLogs?.length ? (
            <p className="text-text-muted">No administrative actions recorded yet.</p>
          ) : (
            overview.recentAdminLogs.map((log) => (
              <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-2 last:border-0">
                <span className="text-text-primary font-medium">{log.action}</span>
                <span className="text-text-muted">
                  by {log.adminEmail} · target {log.targetUid || '—'} · {formatRelative(log.createdAt)}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onOpenChange={(o) => !o && setStatusTarget(null)}
        title={statusTarget?.status === 'disabled' ? 'Re-enable user account?' : 'Disable user account?'}
        description={`Confirm status change for ${statusTarget?.email || 'this user'}. Disabled accounts have their active sessions revoked immediately.`}
        confirmLabel={statusTarget?.status === 'disabled' ? 'Enable Account' : 'Disable Account'}
        onConfirm={handleToggleStatus}
      />
    </div>
  );
}

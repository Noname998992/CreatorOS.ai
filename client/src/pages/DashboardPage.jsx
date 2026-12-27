import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  Sparkles,
  BookmarkCheck,
  FolderKanban,
  Calendar,
  MessageSquare,
  Type,
  Zap,
  FileText,
  ArrowRight,
  Clock,
  Rocket,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge, Skeleton } from '@/components/ui/Badge';
import { ErrorState, EmptyState } from '@/components/shared/StateViews';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/services/api';
import { getGreeting, formatShortDate, formatRelative } from '@/utils/formatters';

const PIE_COLORS = ['#E50914', '#B91C1C', '#7F1D1D', '#52525B', '#A1A1AA', '#3F3F46'];

export function DashboardPage() {
  const { user, profile } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getDashboard();
      setData(res.data);
    } catch (err) {
      setError(err.message || 'Unable to load dashboard analytics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const name = profile?.displayName || user?.displayName || 'Creator';
  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const totals = data?.totals || { generations: 0, drafts: 0, projects: 0, scheduled: 0 };
  const isNewWorkspace =
    !loading && !error && totals.generations === 0 && totals.drafts === 0 && totals.projects === 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6 animate-fade-in">
      {/* Welcome Banner */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-text-muted">{today}</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-text-primary">
            {getGreeting()}, {name}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Live workspace metrics pulled directly from your Firestore account.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to="/ai-chat">
              <MessageSquare className="h-4 w-4 text-accent" /> AI Chat
            </Link>
          </Button>
          <Button size="sm" asChild>
            <Link to="/ai-studio">
              <Sparkles className="h-4 w-4" /> Quick Create
            </Link>
          </Button>
        </div>
      </div>

      {error && <ErrorState title="Dashboard data unavailable" message={error} onRetry={load} />}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'AI Generations', value: totals.generations, icon: Sparkles, hint: 'Total stored outputs' },
          { label: 'Saved Drafts', value: totals.drafts, icon: BookmarkCheck, hint: 'Captions, scripts & hooks' },
          { label: 'Active Projects', value: totals.projects, icon: FolderKanban, hint: 'Owned & shared' },
          { label: 'Upcoming Scheduled', value: totals.scheduled, icon: Calendar, hint: 'Calendar queue' },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label} className="hover:border-accent/40">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium uppercase tracking-wider text-text-muted">
                    {stat.label}
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/15 text-accent">
                    <Icon className="h-4 w-4" />
                  </div>
                </div>
                {loading ? (
                  <Skeleton className="mt-3 h-8 w-16" />
                ) : (
                  <p className="mt-3 font-display text-3xl font-bold text-text-primary">
                    {error ? '—' : stat.value}
                  </p>
                )}
                <p className="mt-1 text-xs text-text-muted">{stat.hint}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Onboarding state for brand new accounts */}
      {isNewWorkspace && (
        <Card className="border-accent/30 crimson-subtle-bg">
          <CardContent className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent text-white">
                <Rocket className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-text-primary">Start your CreatorOS workflow</h2>
                <p className="mt-1 text-sm text-text-secondary max-w-xl">
                  Your workspace is clean and ready. Generate your first caption, open AI Chat, or create a campaign project — every action updates your live dashboard automatically.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <Button asChild size="sm">
                <Link to="/captions">Create First Caption</Link>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link to="/projects">New Project</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Charts Row */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader>
            <CardTitle>Weekly Productivity</CardTitle>
            <CardDescription>AI generations and saved drafts over the last 7 days</CardDescription>
          </CardHeader>
          <CardContent className="h-[260px]">
            {loading ? (
              <Skeleton className="h-full w-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data?.weeklyProductivity || []}>
                  <defs>
                    <linearGradient id="crimsonArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#E50914" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#E50914" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#292929" vertical={false} />
                  <XAxis dataKey="day" stroke="#71717A" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} stroke="#71717A" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#151515',
                      borderColor: '#292929',
                      borderRadius: '8px',
                      color: '#fff',
                      fontSize: '12px',
                    }}
                  />
                  <Area type="monotone" dataKey="generations" name="Generations" stroke="#E50914" strokeWidth={2} fill="url(#crimsonArea)" />
                  <Area type="monotone" dataKey="drafts" name="Saved Drafts" stroke="#A1A1AA" strokeWidth={1.5} fill="transparent" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Content by Category</CardTitle>
            <CardDescription>Distribution of AI tools used</CardDescription>
          </CardHeader>
          <CardContent className="h-[260px] flex flex-col justify-center">
            {loading ? (
              <Skeleton className="h-full w-full" />
            ) : !data?.categoryDistribution?.length ? (
              <p className="text-center text-sm text-text-muted">
                No AI generations recorded yet.
              </p>
            ) : (
              <>
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie
                      data={data.categoryDistribution}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={72}
                      paddingAngle={3}
                    >
                      {data.categoryDistribution.map((entry, index) => (
                        <Cell key={entry.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#151515',
                        borderColor: '#292929',
                        borderRadius: '8px',
                        color: '#fff',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="mt-2 flex flex-wrap justify-center gap-2">
                  {data.categoryDistribution.map((entry, idx) => (
                    <span key={entry.name} className="inline-flex items-center gap-1.5 text-xs text-text-secondary capitalize">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                      />
                      {entry.name} ({entry.value})
                    </span>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { to: '/captions', label: 'Generate Caption', icon: Type, desc: 'Platform-ready copy' },
          { to: '/hooks', label: 'Generate Hooks', icon: Zap, desc: '3-second openers' },
          { to: '/scripts', label: 'Write Video Script', icon: FileText, desc: '7-part structure' },
          { to: '/analyzer', label: 'Analyze Draft', icon: Sparkles, desc: 'Heuristic quality review' },
        ].map((q) => {
          const Icon = q.icon;
          return (
            <Link
              key={q.to}
              to={q.to}
              className="group flex items-center justify-between rounded-xl border border-border bg-card p-4 transition-all hover:border-accent/50 hover:bg-elevated"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/15 text-accent">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-text-primary">{q.label}</p>
                  <p className="text-xs text-text-muted">{q.desc}</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
            </Link>
          );
        })}
      </div>

      {/* Bottom Panels */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Recent Projects */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Recent Projects</CardTitle>
            <Link to="/projects" className="text-xs font-medium text-accent hover:underline">View all</Link>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-2.5"><Skeleton className="h-12" /><Skeleton className="h-12" /></div>
            ) : !data?.recentProjects?.length ? (
              <EmptyState title="No projects yet" description="Create a project to organize scripts and assets." />
            ) : (
              <div className="space-y-2.5">
                {data.recentProjects.map((p) => (
                  <Link
                    key={p.id}
                    to="/projects"
                    className="flex items-center justify-between rounded-lg border border-border bg-surface p-3 hover:border-accent/40"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-text-primary truncate">{p.title}</p>
                      <p className="text-xs text-text-muted">{p.platform}</p>
                    </div>
                    <Badge variant="neutral">{p.status}</Badge>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Upcoming Calendar */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Upcoming Schedule</CardTitle>
            <Link to="/calendar" className="text-xs font-medium text-accent hover:underline">Calendar</Link>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-2.5"><Skeleton className="h-12" /><Skeleton className="h-12" /></div>
            ) : !data?.upcomingCalendar?.length ? (
              <EmptyState title="Nothing scheduled" description="Plan upcoming posts on your content calendar." />
            ) : (
              <div className="space-y-2.5">
                {data.upcomingCalendar.map((entry) => (
                  <Link
                    key={entry.id}
                    to="/calendar"
                    className="flex items-center justify-between rounded-lg border border-border bg-surface p-3 hover:border-accent/40"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-text-primary truncate">{entry.title}</p>
                      <p className="text-xs text-text-muted">{formatShortDate(entry.scheduledAt)}</p>
                    </div>
                    <Badge variant="default">{entry.platform}</Badge>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-2.5"><Skeleton className="h-10" /><Skeleton className="h-10" /></div>
            ) : !data?.recentActivities?.length ? (
              <EmptyState title="No activity yet" description="Your recent generations and updates appear here." />
            ) : (
              <div className="space-y-3">
                {data.recentActivities.slice(0, 5).map((act) => (
                  <div key={act.id} className="flex items-start gap-2.5 text-sm">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                    <div className="min-w-0 flex-1">
                      <p className="text-text-primary truncate font-medium">{act.title}</p>
                      <p className="text-xs text-text-muted capitalize">
                        {act.action?.replace(/_/g, ' ')} · {formatRelative(act.createdAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

import React, { useEffect, useState, useCallback } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Download, Loader2, Info, Sparkles, BookmarkCheck, FolderKanban, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader, ErrorState } from '@/components/shared/StateViews';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { SelectNative } from '@/components/ui/FormControls';
import { Skeleton } from '@/components/ui/Badge';
import { api } from '@/services/api';

const PIE_COLORS = ['#E50914', '#991B1B', '#71717A', '#A1A1AA', '#3F3F46', '#DC2626'];

export function ReportsPage() {
  const [days, setDays] = useState(30);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getReports(days);
      setReport(res.data);
    } catch (err) {
      setError(err.message || 'Unable to load creator reports.');
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    load();
  }, [load]);

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      const blob = await api.downloadReportPdf(days);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `CreatorOS-Report-${days}d-${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('PDF report downloaded.');
    } catch (err) {
      toast.error(err.message || 'PDF export failed.');
    } finally {
      setExporting(false);
    }
  };

  const s = report?.summary || {};

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6 animate-fade-in">
      <PageHeader
        title="Creator Reports & Analytics"
        description="Track your internal CreatorOS.ai productivity trends and export downloadable PDF summaries."
        actions={
          <>
            <SelectNative value={days} onChange={(e) => setDays(Number(e.target.value))} className="w-36 h-9 text-xs">
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
            </SelectNative>
            <Button onClick={handleExportPdf} disabled={exporting || !report}>
              {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Export PDF
            </Button>
          </>
        }
      />

      <div className="flex items-start gap-2.5 rounded-xl border border-border bg-surface px-4 py-3 text-xs text-text-secondary">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        <p>
          These analytics reflect <strong>internal CreatorOS.ai application usage only</strong>. Actual Instagram or YouTube audience metrics are never fabricated and require authorized platform API connections.
        </p>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total AI Generations', value: s.totalGenerations ?? 0, icon: Sparkles },
          { label: 'Saved Drafts', value: s.totalDrafts ?? 0, icon: BookmarkCheck },
          { label: 'Total Projects', value: s.totalProjects ?? 0, icon: FolderKanban },
          { label: 'Completion Rate', value: `${s.completionRate ?? 0}%`, icon: CheckCircle2 },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label}>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium uppercase tracking-wider text-text-muted">{item.label}</span>
                  <Icon className="h-4 w-4 text-accent" />
                </div>
                {loading ? <Skeleton className="mt-3 h-8 w-16" /> : (
                  <p className="mt-2 font-display text-3xl font-bold text-text-primary">{item.value}</p>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>AI Generation Activity</CardTitle>
            <CardDescription>Daily workspace generation trend</CardDescription>
          </CardHeader>
          <CardContent className="h-[270px]">
            {loading ? <Skeleton className="h-full" /> : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={report?.activitySeries || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#292929" vertical={false} />
                  <XAxis dataKey="label" stroke="#71717A" fontSize={11} />
                  <YAxis allowDecimals={false} stroke="#71717A" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: '#151515', borderColor: '#292929', borderRadius: '8px', color: '#fff', fontSize: '12px' }} />
                  <Line type="monotone" dataKey="generations" stroke="#E50914" strokeWidth={2.5} dot={{ r: 3, fill: '#E50914' }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>AI Tool Usage</CardTitle>
            <CardDescription>Breakdown by generator module</CardDescription>
          </CardHeader>
          <CardContent className="h-[270px]">
            {loading ? <Skeleton className="h-full" /> : !report?.toolUsage?.length ? (
              <p className="pt-20 text-center text-sm text-text-muted">No AI tool usage in this period.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={report.toolUsage}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#292929" vertical={false} />
                  <XAxis dataKey="name" stroke="#A1A1AA" fontSize={11} />
                  <YAxis allowDecimals={false} stroke="#71717A" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: '#151515', borderColor: '#292929', borderRadius: '8px', color: '#fff', fontSize: '12px' }} />
                  <Bar dataKey="count" fill="#E50914" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Saved Drafts by Type</CardTitle></CardHeader>
          <CardContent className="h-[240px]">
            {loading ? <Skeleton className="h-full" /> : !report?.draftDistribution?.length ? (
              <p className="pt-16 text-center text-sm text-text-muted">No saved drafts yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={report.draftDistribution} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={48} outerRadius={80} paddingAngle={3}>
                    {report.draftDistribution.map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: '#151515', borderColor: '#292929', borderRadius: '8px', color: '#fff', fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Project Status Summary</CardTitle></CardHeader>
          <CardContent className="h-[240px]">
            {loading ? <Skeleton className="h-full" /> : !report?.projectStatuses?.length ? (
              <p className="pt-16 text-center text-sm text-text-muted">No projects created yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={report.projectStatuses}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#292929" vertical={false} />
                  <XAxis dataKey="name" stroke="#A1A1AA" fontSize={11} />
                  <YAxis allowDecimals={false} stroke="#71717A" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: '#151515', borderColor: '#292929', borderRadius: '8px', color: '#fff', fontSize: '12px' }} />
                  <Bar dataKey="value" fill="#8B0000" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

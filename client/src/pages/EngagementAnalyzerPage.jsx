import React, { useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Gauge, Loader2, Info, CheckCircle2, AlertTriangle, Copy, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader, EmptyState, ConfigBanner } from '@/components/shared/StateViews';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Textarea, Label, SelectNative } from '@/components/ui/FormControls';
import { Badge } from '@/components/ui/Badge';
import { api } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { copyToClipboard } from '@/utils/exportUtils';

const SCORE_LABELS = {
  hookStrength: 'Hook Strength',
  readability: 'Readability',
  audienceRelevance: 'Audience Fit',
  hashtagRelevance: 'Hashtags',
  ctaQuality: 'CTA Quality',
  contentClarity: 'Clarity',
  contentStructure: 'Structure',
};

export function EngagementAnalyzerPage() {
  const { backendStatus } = useAuth();
  const [form, setForm] = useState({
    caption: '',
    hashtags: '',
    hook: '',
    platform: 'Instagram',
    category: 'Educational',
    audience: 'Young creators & students',
  });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleAnalyze = async (e) => {
    e.preventDefault();
    if (form.caption.trim().length < 10) {
      toast.error('Enter a caption of at least 10 characters.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.analyzeEngagement(form);
      setResult(res.data);
      toast.success('Quality analysis complete.');
    } catch (err) {
      toast.error(err.message || 'Analysis failed.');
    } finally {
      setLoading(false);
    }
  };

  const chartData = result
    ? Object.entries(result.scores || {}).map(([key, score]) => ({
        metric: SCORE_LABELS[key] || key,
        score,
      }))
    : [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6 animate-fade-in">
      <PageHeader
        title="Engagement Analyzer"
        description="AI-assisted content-quality evaluation using transparent text signals and a 7-dimension rubric."
        badge={<Badge variant="neutral">Heuristic Estimate</Badge>}
      />

      <div className="flex items-start gap-2.5 rounded-xl border border-border bg-surface px-4 py-3 text-xs text-text-secondary">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        <p>
          <strong className="text-text-primary">Transparency notice:</strong> Scores are AI-assisted content-quality estimates evaluating writing craft (clarity, structure, CTA, readability). They do <strong>not</strong> predict guaranteed real-world views, likes, shares, or virality.
        </p>
      </div>

      {backendStatus && !backendStatus.integrations?.gemini && (
        <ConfigBanner missing={['GEMINI_API_KEY (in server/.env)']} compact />
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5 h-fit">
          <CardHeader><CardTitle>Content Draft</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleAnalyze} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="an-hook">Opening Hook (optional)</Label>
                <Input
                  id="an-hook"
                  placeholder="First line or spoken hook"
                  value={form.hook}
                  onChange={(e) => setForm({ ...form, hook: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="an-cap">Caption *</Label>
                <Textarea
                  id="an-cap"
                  rows={6}
                  placeholder="Paste your draft caption here..."
                  value={form.caption}
                  onChange={(e) => setForm({ ...form, caption: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="an-tags">Hashtags</Label>
                <Input
                  id="an-tags"
                  placeholder="#creator #contentstrategy #reels"
                  value={form.hashtags}
                  onChange={(e) => setForm({ ...form, hashtags: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="an-plat">Platform</Label>
                  <SelectNative id="an-plat" value={form.platform} onChange={(e) => setForm({ ...form, platform: e.target.value })}>
                    {['Instagram', 'YouTube', 'LinkedIn', 'Facebook', 'X'].map((p) => <option key={p} value={p}>{p}</option>)}
                  </SelectNative>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="an-cat">Category</Label>
                  <Input id="an-cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="an-aud">Target Audience</Label>
                <Input id="an-aud" value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })} />
              </div>
              <Button type="submit" className="w-full" size="lg" disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Gauge className="h-4 w-4" />}
                {loading ? 'Analyzing Draft...' : 'Analyze Quality'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="lg:col-span-7 space-y-5">
          {!result ? (
            <EmptyState
              icon={Gauge}
              title="Paste a draft to review"
              description="Receive an overall quality estimate, 7 category scores, deterministic text signals, strengths, weaknesses, and a revised caption."
            />
          ) : (
            <>
              <Card>
                <CardContent className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                      AI-Assisted Quality Estimate
                    </p>
                    <p className="mt-1 font-display text-5xl font-bold text-text-primary">
                      {result.overallScore}<span className="text-xl text-text-muted">/100</span>
                    </p>
                    <p className="mt-1 text-xs text-text-muted">Not a performance or virality guarantee.</p>
                  </div>
                  {result.signals && (
                    <div className="grid grid-cols-2 gap-x-5 gap-y-1.5 text-xs text-text-secondary">
                      <span>Words: <strong className="text-text-primary">{result.signals.wordCount}</strong></span>
                      <span>Sentences: <strong className="text-text-primary">{result.signals.sentenceCount}</strong></span>
                      <span>Hashtags: <strong className="text-text-primary">{result.signals.hashtagCount}</strong></span>
                      <span>CTA cue: <strong className="text-text-primary">{result.signals.hasCTAKeyword ? 'Detected' : 'Missing'}</strong></span>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>7-Dimension Breakdown</CardTitle>
                  <CardDescription>Individual heuristic rubric scores (0–100)</CardDescription>
                </CardHeader>
                <CardContent className="h-[250px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} layout="vertical" margin={{ left: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#292929" horizontal={false} />
                      <XAxis type="number" domain={[0, 100]} stroke="#71717A" fontSize={12} />
                      <YAxis type="category" dataKey="metric" stroke="#A1A1AA" fontSize={12} width={96} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#151515',
                          borderColor: '#292929',
                          borderRadius: '8px',
                          color: '#fff',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="score" fill="#E50914" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <div className="grid gap-4 sm:grid-cols-2">
                <Card>
                  <CardHeader><CardTitle className="text-sm flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-400" /> Strengths</CardTitle></CardHeader>
                  <CardContent>
                    <ul className="space-y-1.5 text-sm text-text-secondary list-disc pl-4">
                      {(result.strengths || []).map((s, i) => <li key={i}>{s}</li>)}
                    </ul>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle className="text-sm flex items-center gap-1.5"><AlertTriangle className="h-4 w-4 text-amber-400" /> Weaknesses</CardTitle></CardHeader>
                  <CardContent>
                    <ul className="space-y-1.5 text-sm text-text-secondary list-disc pl-4">
                      {(result.weaknesses || []).map((w, i) => <li key={i}>{w}</li>)}
                    </ul>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader><CardTitle className="text-sm">Recommended Edits</CardTitle></CardHeader>
                <CardContent>
                  <ol className="space-y-1.5 text-sm text-text-secondary list-decimal pl-4">
                    {(result.recommendations || []).map((r, i) => <li key={i}>{r}</li>)}
                  </ol>
                </CardContent>
              </Card>

              {result.revisedCaption && (
                <Card className="border-accent/30">
                  <CardHeader className="flex-row items-center justify-between">
                    <CardTitle className="text-sm flex items-center gap-1.5">
                      <Sparkles className="h-4 w-4 text-accent" /> Suggested Revised Caption
                    </CardTitle>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        await copyToClipboard(result.revisedCaption);
                        toast.success('Revised caption copied.');
                      }}
                    >
                      <Copy className="h-3.5 w-3.5" /> Copy
                    </Button>
                  </CardHeader>
                  <CardContent>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-text-primary">
                      {result.revisedCaption}
                    </p>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

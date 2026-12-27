import React, { useState } from 'react';
import { Zap, Copy, BookmarkPlus, Loader2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader, EmptyState, ConfigBanner } from '@/components/shared/StateViews';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Textarea, Label, SelectNative } from '@/components/ui/FormControls';
import { Badge } from '@/components/ui/Badge';
import { api } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { copyToClipboard } from '@/utils/exportUtils';

const PLATFORMS = ['Instagram Reels', 'YouTube Shorts', 'YouTube', 'Instagram', 'LinkedIn', 'X'];
const CATEGORIES = ['Educational', 'Entertainment', 'Personal Vlog', 'Promotional', 'Storytelling'];
const TONES = ['Motivational', 'Casual', 'Professional', 'Funny', 'Emotional', 'Storytelling', 'Educational'];
const FRAMEWORKS = [
  { value: 'Open', label: 'Open (AI Picks Best)' },
  { value: 'PAS', label: 'PAS (Problem → Agitate → Solution)' },
  { value: 'AIDA', label: 'AIDA (Attention → Interest → Desire → Action)' },
  { value: 'Contrarian', label: 'Contrarian Take' },
  { value: 'Story-Loop', label: 'Story-Loop (Cliffhanger + Loop)' },
  { value: 'POV', label: 'POV (Relatable Moment)' },
  { value: 'Listicle', label: 'Listicle (Numbered Payoff)' },
];

export function HookGeneratorPage() {
  const { backendStatus } = useAuth();
  const [form, setForm] = useState({
    topic: '',
    audience: 'College creators & builders',
    platform: 'Instagram Reels',
    category: 'Educational',
    framework: 'Open',
    tone: 'Storytelling',
    duration: '30-60 seconds',
    variations: 5,
  });
  const [hooks, setHooks] = useState([]);
  const [loading, setLoading] = useState(false);

  const handleGenerate = async (e) => {
    e?.preventDefault();
    if (form.topic.trim().length < 3) {
      toast.error('Enter a topic to generate hooks.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.generateHooks({ ...form, variations: Number(form.variations) });
      setHooks(res.data?.hooks || []);
      toast.success(`Generated ${res.data?.hooks?.length || 0} hooks.`);
    } catch (err) {
      toast.error(err.message || 'Hook generation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (item) => {
    try {
      await api.createDraft({
        title: `Hook: ${item.hook.slice(0, 50)}`,
        type: 'hook',
        content: item,
        plainText: `${item.hook}\nOpening: ${item.openingLine}\nTransition: ${item.transition}`,
        platform: form.platform,
        tags: [item.category, form.framework, form.category].filter(Boolean),
      });
      toast.success('Hook saved to Drafts.');
    } catch (err) {
      toast.error(err.message || 'Save failed.');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6 animate-fade-in">
      <PageHeader
        title="Hook Generator"
        description="Generate high-retention opening hooks using proven influencer frameworks, spoken openers, and smooth transitions."
      />

      {backendStatus && !backendStatus.integrations?.gemini && (
        <ConfigBanner missing={['GEMINI_API_KEY (in server/.env)']} compact />
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-4 h-fit">
          <CardHeader><CardTitle>Hook Settings</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleGenerate} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="hook-topic">Topic *</Label>
                <Textarea
                  id="hook-topic"
                  rows={3}
                  placeholder="e.g., Why most beginner YouTube channels quit after video 8"
                  value={form.topic}
                  onChange={(e) => setForm({ ...form, topic: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hook-framework">Influencer Framework</Label>
                <SelectNative
                  id="hook-framework"
                  value={form.framework}
                  onChange={(e) => setForm({ ...form, framework: e.target.value })}
                >
                  {FRAMEWORKS.map((fw) => (
                    <option key={fw.value} value={fw.value}>{fw.label}</option>
                  ))}
                </SelectNative>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hook-aud">Audience</Label>
                <Input id="hook-aud" value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="hook-plat">Platform</Label>
                  <SelectNative id="hook-plat" value={form.platform} onChange={(e) => setForm({ ...form, platform: e.target.value })}>
                    {PLATFORMS.map((p) => <option key={p} value={p}>{p}</option>)}
                  </SelectNative>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="hook-cat">Category</Label>
                  <SelectNative id="hook-cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </SelectNative>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="hook-tone">Tone</Label>
                  <SelectNative id="hook-tone" value={form.tone} onChange={(e) => setForm({ ...form, tone: e.target.value })}>
                    {TONES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </SelectNative>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="hook-dur">Duration</Label>
                  <Input id="hook-dur" value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} />
                </div>
              </div>
              <Button type="submit" className="w-full" size="lg" disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
                {loading ? 'Generating Hooks...' : 'Generate Hooks'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="lg:col-span-8 space-y-4">
          {hooks.length === 0 ? (
            <EmptyState
              icon={Zap}
              title="No hooks generated yet"
              description="Enter your video topic and platform to create scroll-stopping opening lines with transition bridges."
            />
          ) : (
            <>
              {hooks.map((item, idx) => (
                <Card key={item.id || idx} className="hover:border-accent/40">
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="default">{item.category}</Badge>
                        <Badge variant="neutral">Hook #{idx + 1}</Badge>
                      </div>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={async () => {
                            await copyToClipboard(item.hook);
                            toast.success('Hook copied.');
                          }}
                          aria-label="Copy hook"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-accent"
                          onClick={() => handleSave(item)}
                          aria-label="Save hook"
                        >
                          <BookmarkPlus className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <Input
                      value={item.hook}
                      onChange={(e) =>
                        setHooks((prev) =>
                          prev.map((h, i) => (i === idx ? { ...h, hook: e.target.value } : h))
                        )
                      }
                      className="font-semibold text-base"
                    />
                    {item.openingLine && (
                      <p className="text-sm text-text-secondary">
                        <strong className="text-text-primary">Opening line:</strong> {item.openingLine}
                      </p>
                    )}
                    {item.transition && (
                      <p className="text-sm text-text-secondary">
                        <strong className="text-text-primary">Transition:</strong> {item.transition}
                      </p>
                    )}
                    {item.explanation && (
                      <p className="rounded-lg bg-surface border border-border px-3 py-2 text-xs text-text-muted">
                        {item.explanation}
                      </p>
                    )}
                  </CardContent>
                </Card>
              ))}
              <Button variant="outline" onClick={handleGenerate} disabled={loading}>
                <RefreshCw className="h-4 w-4" /> Regenerate Hooks
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

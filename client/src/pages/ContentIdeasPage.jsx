import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lightbulb, BookmarkPlus, FileText, Type, Loader2, CheckCircle2, Info } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader, EmptyState, ConfigBanner } from '@/components/shared/StateViews';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Label, SelectNative } from '@/components/ui/FormControls';
import { Badge } from '@/components/ui/Badge';
import { api } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';

export function ContentIdeasPage() {
  const { backendStatus } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    niche: '',
    audience: 'Young creators & students',
    platform: 'Instagram',
    topic: '',
    format: 'Reels & Carousels',
    language: 'English',
    count: 6,
  });
  const [ideas, setIdeas] = useState([]);
  const [disclaimer, setDisclaimer] = useState('');
  const [completed, setCompleted] = useState({});
  const [loading, setLoading] = useState(false);

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (form.niche.trim().length < 2) {
      toast.error('Please enter your creator niche.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.generateIdeas({ ...form, count: Number(form.count) });
      setIdeas(res.data?.ideas || []);
      setDisclaimer(res.data?.disclaimer || '');
      toast.success(`Brainstormed ${res.data?.ideas?.length || 0} content ideas.`);
    } catch (err) {
      toast.error(err.message || 'Idea generation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (idea) => {
    try {
      await api.createDraft({
        title: idea.title,
        type: 'idea',
        content: idea,
        plainText: `${idea.title}\n\n${idea.concept}\n\n${idea.description}\nHook: ${idea.hookIdea}`,
        platform: form.platform,
        tags: [idea.theme, idea.format].filter(Boolean),
      });
      toast.success('Idea saved to Drafts.');
    } catch (err) {
      toast.error(err.message || 'Could not save idea.');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6 animate-fade-in">
      <PageHeader
        title="Content Idea Generator"
        description="Brainstorm structured content concepts, formats, pillars, and hooks — clearly labeled as AI strategic ideas."
      />

      {backendStatus && !backendStatus.integrations?.gemini && (
        <ConfigBanner missing={['GEMINI_API_KEY (in server/.env)']} compact />
      )}

      <Card>
        <CardHeader><CardTitle>Brainstorm Parameters</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleGenerate} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="idea-niche">Creator Niche *</Label>
              <Input
                id="idea-niche"
                placeholder="e.g., AI Tools, Fitness, Coding"
                value={form.niche}
                onChange={(e) => setForm({ ...form, niche: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="idea-aud">Target Audience</Label>
              <Input id="idea-aud" value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="idea-plat">Platform</Label>
              <SelectNative id="idea-plat" value={form.platform} onChange={(e) => setForm({ ...form, platform: e.target.value })}>
                {['Instagram', 'YouTube', 'YouTube Shorts', 'Instagram Reels', 'LinkedIn', 'X', 'Facebook'].map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </SelectNative>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="idea-topic">Focus Topic (optional)</Label>
              <Input id="idea-topic" placeholder="e.g., Time management" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="idea-format">Content Format</Label>
              <Input id="idea-format" value={form.format} onChange={(e) => setForm({ ...form, format: e.target.value })} />
            </div>
            <div className="flex items-end">
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lightbulb className="h-4 w-4" />}
                {loading ? 'Brainstorming...' : 'Generate Ideas'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {disclaimer && (
        <div className="flex items-start gap-2 rounded-lg border border-border bg-surface px-4 py-2.5 text-xs text-text-secondary">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
          <span>{disclaimer}</span>
        </div>
      )}

      {ideas.length === 0 ? (
        <EmptyState
          icon={Lightbulb}
          title="No brainstormed ideas yet"
          description="Enter your niche above to generate structured content ideas you can save or convert straight into scripts and captions."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {ideas.map((idea, idx) => {
            const done = Boolean(completed[idx]);
            return (
              <Card key={idea.id || idx} className={`flex flex-col justify-between ${done ? 'opacity-70' : ''}`}>
                <CardContent className="p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant="default">{idea.format}</Badge>
                      <Badge variant="neutral">{idea.theme}</Badge>
                    </div>
                    <button
                      onClick={() => setCompleted((c) => ({ ...c, [idx]: !c[idx] }))}
                      className={`text-xs inline-flex items-center gap-1 ${done ? 'text-emerald-400' : 'text-text-muted hover:text-text-primary'}`}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                    </button>
                  </div>
                  <h3 className={`text-base font-semibold text-text-primary ${done ? 'line-through' : ''}`}>
                    {idea.title}
                  </h3>
                  <p className="text-sm text-text-secondary">{idea.concept}</p>
                  <p className="text-xs text-text-muted">{idea.description}</p>
                  {idea.hookIdea && (
                    <div className="rounded-lg border border-border bg-surface p-2.5 text-xs">
                      <span className="font-semibold text-accent">Hook idea:</span> {idea.hookIdea}
                    </div>
                  )}
                </CardContent>
                <div className="flex flex-wrap items-center gap-2 border-t border-border p-3">
                  <Button variant="ghost" size="sm" onClick={() => handleSave(idea)}>
                    <BookmarkPlus className="h-3.5 w-3.5" /> Save
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => navigate('/scripts', { state: { topic: idea.title } })}
                  >
                    <FileText className="h-3.5 w-3.5" /> Script
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => navigate('/captions')}
                  >
                    <Type className="h-3.5 w-3.5" /> Caption
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

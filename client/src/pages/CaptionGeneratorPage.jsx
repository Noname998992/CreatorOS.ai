import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Copy,
  BookmarkPlus,
  Download,
  RefreshCw,
  Loader2,
  Trash2,
  Hash,
  Video,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader, EmptyState, ConfigBanner } from '@/components/shared/StateViews';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Textarea, Label, SelectNative } from '@/components/ui/FormControls';
import { Badge } from '@/components/ui/Badge';
import { api } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { copyToClipboard, downloadTextFile } from '@/utils/exportUtils';

const PLATFORMS = ['Instagram', 'YouTube', 'Facebook', 'LinkedIn', 'X'];
const TONES = ['Professional', 'Funny', 'Emotional', 'Motivational', 'Educational', 'Casual', 'Storytelling', 'Promotional'];
const MAX_VIDEO_BYTES = 500 * 1024 * 1024;
const VIDEO_MIME_TYPES = ['video/mp4', 'video/quicktime', 'video/webm'];

export function CaptionGeneratorPage() {
  const { backendStatus } = useAuth();
  const [form, setForm] = useState({
    topic: '',
    videoNotes: '',
    platform: 'Instagram',
    audience: 'College students & young creators',
    niche: 'Tech & Productivity',
    tone: 'Casual',
    language: 'English',
    length: 'Medium',
    includeHashtags: true,
    hashtagCount: 8,
    includeCTA: true,
    ctaStyle: 'Ask viewers to save and comment',
    variations: 3,
  });
  const [results, setResults] = useState([]);
  const [projects, setProjects] = useState([]);
  const [selectedProject, setSelectedProject] = useState('');
  const [loading, setLoading] = useState(false);
  const [videoFile, setVideoFile] = useState(null);
  const videoInputRef = useRef(null);

  useEffect(() => {
    api.listProjects().then((res) => setProjects(res.data || [])).catch(() => {});
  }, []);

  const updateField = (key, val) => setForm((prev) => ({ ...prev, [key]: val }));

  const handleGenerate = async (e) => {
    e?.preventDefault();
    if (form.topic.trim().length < 3 && !videoFile) {
      toast.error('Enter a content topic or attach a video.');
      return;
    }
    setLoading(true);
    try {
      const requestData = {
        ...form,
        topic: form.topic.trim(),
        hashtagCount: Number(form.hashtagCount),
        variations: Number(form.variations),
      };
      let body = requestData;
      if (videoFile) {
        body = new FormData();
        body.append('payload', JSON.stringify(requestData));
        body.append('video', videoFile);
      }
      const res = await api.generateCaptions(body);
      setResults(res.data?.variations || []);
      toast.success(`Generated ${res.data?.variations?.length || 0} caption variations.`);
    } catch (err) {
      toast.error(err.message || 'Caption generation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleEditVariation = (idx, newText) => {
    setResults((prev) => prev.map((v, i) => (i === idx ? { ...v, caption: newText } : v)));
  };

  const handleSave = async (item) => {
    const fullText = `${item.caption}\n\n${item.cta ? `${item.cta}\n\n` : ''}${(item.hashtags || []).join(' ')}`.trim();
    try {
      await api.createDraft({
        title: `${form.platform} Caption: ${(form.topic || 'Video caption').slice(0, 48)}`,
        type: 'caption',
        content: item,
        plainText: fullText,
        platform: form.platform,
        tags: (item.hashtags || []).map((t) => t.replace('#', '')).slice(0, 8),
        projectId: selectedProject || null,
      });
      toast.success('Caption saved to Drafts.');
    } catch (err) {
      toast.error(err.message || 'Could not save draft.');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6 animate-fade-in">
      <PageHeader
        title="Caption Generator"
        description="Craft platform-specific captions with tailored tone, hashtags, emojis, and call-to-action ideas."
      />

      {backendStatus && !backendStatus.integrations?.gemini && (
        <ConfigBanner missing={['GEMINI_API_KEY (in server/.env)']} compact />
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Form Panel */}
        <Card className="lg:col-span-5 h-fit">
          <CardHeader>
            <CardTitle>Caption Brief</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleGenerate} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="cap-topic">Content Topic or Angle</Label>
                <Textarea
                  id="cap-topic"
                  rows={3}
                  placeholder="e.g., 5 realistic study habits. Optional when you attach a video."
                  value={form.topic}
                  onChange={(e) => updateField('topic', e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cap-video">Attach a Video (optional)</Label>
                <Input
                  ref={videoInputRef}
                  id="cap-video"
                  type="file"
                  accept={VIDEO_MIME_TYPES.join(',')}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    if (!VIDEO_MIME_TYPES.includes(file.type)) {
                      toast.error('Choose an MP4, MOV, or WebM video.');
                      e.target.value = '';
                      return;
                    }
                    if (file.size > MAX_VIDEO_BYTES) {
                      toast.error('Video must be 500 MB or smaller.');
                      e.target.value = '';
                      return;
                    }
                    setVideoFile(file);
                  }}
                />
                <p className="text-xs text-text-muted">
                  MP4, MOV, or WebM · maximum 500 MB. The video is removed after Gemini finishes; CreatorOS does not retain it.
                </p>
                {videoFile && (
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface p-3">
                    <div className="flex min-w-0 items-center gap-2 text-sm text-text-secondary">
                      <Video className="h-4 w-4 shrink-0 text-accent" />
                      <span className="truncate">{videoFile.name}</span>
                      <span className="shrink-0 text-xs text-text-muted">
                        {(videoFile.size / (1024 * 1024)).toFixed(2)} MB
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 shrink-0"
                      onClick={() => {
                        setVideoFile(null);
                        if (videoInputRef.current) videoInputRef.current.value = '';
                      }}
                      aria-label="Remove attached video"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cap-video-notes">What Should the AI Know? (optional)</Label>
                <Textarea
                  id="cap-video-notes"
                  rows={2}
                  maxLength={1000}
                  placeholder="Add the message, product details, or moment you want the caption to emphasize."
                  value={form.videoNotes}
                  onChange={(e) => updateField('videoNotes', e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="cap-platform">Platform</Label>
                  <SelectNative
                    id="cap-platform"
                    value={form.platform}
                    onChange={(e) => updateField('platform', e.target.value)}
                  >
                    {PLATFORMS.map((p) => <option key={p} value={p}>{p}</option>)}
                  </SelectNative>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cap-tone">Tone</Label>
                  <SelectNative
                    id="cap-tone"
                    value={form.tone}
                    onChange={(e) => updateField('tone', e.target.value)}
                  >
                    {TONES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </SelectNative>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="cap-niche">Content Niche</Label>
                  <Input id="cap-niche" value={form.niche} onChange={(e) => updateField('niche', e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cap-lang">Language</Label>
                  <Input id="cap-lang" value={form.language} onChange={(e) => updateField('language', e.target.value)} />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cap-aud">Target Audience</Label>
                <Input id="cap-aud" value={form.audience} onChange={(e) => updateField('audience', e.target.value)} />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="cap-len">Length</Label>
                  <SelectNative
                    id="cap-len"
                    value={form.length}
                    onChange={(e) => updateField('length', e.target.value)}
                  >
                    <option value="Short">Short</option>
                    <option value="Medium">Medium</option>
                    <option value="Long">Long</option>
                  </SelectNative>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cap-var">Variations</Label>
                  <SelectNative
                    id="cap-var"
                    value={form.variations}
                    onChange={(e) => updateField('variations', Number(e.target.value))}
                  >
                    {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} variations</option>)}
                  </SelectNative>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cap-cta">CTA Preference</Label>
                <Input
                  id="cap-cta"
                  placeholder="e.g., Comment GUIDE for the checklist"
                  value={form.ctaStyle}
                  onChange={(e) => updateField('ctaStyle', e.target.value)}
                  disabled={!form.includeCTA}
                />
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-text-secondary">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.includeHashtags}
                    onChange={(e) => updateField('includeHashtags', e.target.checked)}
                    className="accent-[#E50914]"
                  />
                  Include Hashtags
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.includeCTA}
                    onChange={(e) => updateField('includeCTA', e.target.checked)}
                    className="accent-[#E50914]"
                  />
                  Include CTA
                </label>
              </div>

              {projects.length > 0 && (
                <div className="space-y-1.5">
                  <Label htmlFor="cap-proj">Link Saved Draft to Project (optional)</Label>
                  <SelectNative
                    id="cap-proj"
                    value={selectedProject}
                    onChange={(e) => setSelectedProject(e.target.value)}
                  >
                    <option value="">No project</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>{p.title}</option>
                    ))}
                  </SelectNative>
                </div>
              )}

              <Button type="submit" className="w-full" size="lg" disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {loading ? 'Generating Captions...' : 'Generate Captions'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Results Panel */}
        <div className="lg:col-span-7 space-y-4">
          {results.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title="Ready to generate captions"
              description="Fill out your caption brief on the left and click Generate Captions to receive editable variations, hashtags, and CTAs from Gemini."
            />
          ) : (
            results.map((item, idx) => {
              const copyText = `${item.caption}\n\n${item.cta || ''}\n${(item.hashtags || []).join(' ')}`.trim();
              return (
                <Card key={item.id || idx}>
                  <CardHeader className="flex-row items-center justify-between gap-2 pb-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="default">{item.label}</Badge>
                      <Badge variant="neutral">{form.platform}</Badge>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={async () => {
                          await copyToClipboard(copyText);
                          toast.success('Caption copied.');
                        }}
                        aria-label="Copy caption"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => downloadTextFile(`caption-${idx + 1}.txt`, copyText)}
                        aria-label="Download caption"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-accent"
                        onClick={() => handleSave(item)}
                        aria-label="Save draft"
                      >
                        <BookmarkPlus className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => setResults((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Remove variation"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <Textarea
                      rows={5}
                      value={item.caption}
                      onChange={(e) => handleEditVariation(idx, e.target.value)}
                      className="text-sm leading-relaxed"
                    />
                    {item.cta && (
                      <p className="text-xs text-text-secondary">
                        <strong className="text-text-primary">CTA:</strong> {item.cta}
                      </p>
                    )}
                    {item.hashtags?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {item.hashtags.map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center gap-0.5 rounded-md border border-border bg-surface px-2 py-0.5 text-xs text-text-secondary"
                          >
                            <Hash className="h-3 w-3 text-accent" />
                            {tag.replace('#', '')}
                          </span>
                        ))}
                      </div>
                    )}
                    {item.explanation && (
                      <p className="rounded-lg bg-surface px-3 py-2 text-xs text-text-muted border border-border">
                        <strong className="text-text-secondary">Why it works:</strong> {item.explanation}
                      </p>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
          {results.length > 0 && (
            <Button variant="outline" onClick={handleGenerate} disabled={loading}>
              <RefreshCw className="h-4 w-4" /> Regenerate All Variations
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

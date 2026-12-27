import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  FileText,
  Copy,
  Download,
  BookmarkPlus,
  RefreshCw,
  Loader2,
  Clock,
  AlignLeft,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader, EmptyState, ConfigBanner } from '@/components/shared/StateViews';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Textarea, Label, SelectNative } from '@/components/ui/FormControls';
import { Badge } from '@/components/ui/Badge';
import { api } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { countWords, estimateSpeakingDuration } from '@/utils/formatters';
import { copyToClipboard, downloadTextFile, formatScriptAsText } from '@/utils/exportUtils';

const SCRIPT_TYPES = [
  'Instagram Reels',
  'YouTube Shorts',
  'Long-form YouTube Video',
  'Educational Video',
  'Personal Vlog',
  'Product Promotion',
  'Storytelling Video',
];

const SECTION_LABELS = [
  { key: 'hook', label: '1. Opening Hook' },
  { key: 'intro', label: '2. Introduction' },
  { key: 'mainContent', label: '3. Main Content' },
  { key: 'supportingPoints', label: '4. Supporting Points', isList: true },
  { key: 'transitions', label: '5. Transitions' },
  { key: 'cta', label: '6. Call to Action' },
  { key: 'ending', label: '7. Ending' },
];

const FRAMEWORKS = [
  { value: 'Open', label: 'Open (AI Picks Best)' },
  { value: 'PAS', label: 'PAS (Problem → Agitate → Solution)' },
  { value: 'AIDA', label: 'AIDA (Attention → Interest → Desire → Action)' },
  { value: 'Contrarian', label: 'Contrarian Take' },
  { value: 'Story-Loop', label: 'Story-Loop (Cliffhanger + Loop)' },
  { value: 'POV', label: 'POV (Relatable Moment)' },
  { value: 'Listicle', label: 'Listicle (Numbered Payoff)' },
];

export function ScriptGeneratorPage() {
  const location = useLocation();
  const { backendStatus } = useAuth();
  const [form, setForm] = useState({
    topic: location.state?.topic || '',
    scriptType: 'Instagram Reels',
    framework: 'PAS',
    platform: 'Instagram Reels',
    duration: '60 seconds',
    language: 'English',
    tone: 'Storytelling',
    audience: 'Content creators and students',
    objective: 'Educate viewers and encourage saves',
  });
  const [script, setScript] = useState(null);
  const [loading, setLoading] = useState(false);
  const [regenSection, setRegenSection] = useState('');

  useEffect(() => {
    if (location.state?.topic) {
      setForm((prev) => ({ ...prev, topic: location.state.topic }));
    }
  }, [location.state]);

  const handleGenerate = async (e) => {
    e?.preventDefault();
    if (form.topic.trim().length < 3) {
      toast.error('Please enter a script topic.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.generateScript(form);
      setScript(res.data?.script || null);
      toast.success('Full 7-part script generated.');
    } catch (err) {
      toast.error(err.message || 'Script generation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerateSection = async (sectionKey) => {
    if (!script) return;
    setRegenSection(sectionKey);
    try {
      const res = await api.generateScript({
        ...form,
        regenerateSection: sectionKey,
        existingScript: script,
        saveToHistory: false,
      });
      setScript((prev) => ({ ...prev, [sectionKey]: res.data?.content }));
      toast.success(`Regenerated ${sectionKey} section.`);
    } catch (err) {
      toast.error(err.message || 'Section regeneration failed.');
    } finally {
      setRegenSection('');
    }
  };

  const saveScript = async () => {
    if (!script) return;
    try {
      await api.createDraft({
        title: script.title || form.topic.slice(0, 60),
        type: 'script',
        content: script,
        plainText: formatScriptAsText(script),
        platform: form.platform,
        tags: [form.scriptType, form.framework].filter(Boolean),
      });
      toast.success('Script saved to Drafts.');
    } catch (err) {
      toast.error(err.message || 'Could not save script.');
    }
  };

  const plainText = formatScriptAsText(script);
  const words = countWords(plainText);
  const durationEstimate = estimateSpeakingDuration(words);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6 animate-fade-in">
      <PageHeader
        title="Script Generator"
        description="Write structured 7-part influencer scripts using PAS, AIDA, Story-Loop, Contrarian, POV, or Listicle frameworks."
        actions={
          script && (
            <>
              <Button variant="outline" size="sm" onClick={async () => { await copyToClipboard(plainText); toast.success('Script copied.'); }}>
                <Copy className="h-3.5 w-3.5" /> Copy
              </Button>
              <Button variant="outline" size="sm" onClick={() => downloadTextFile(`${(script.title || 'script').replace(/\s+/g, '-')}.txt`, plainText)}>
                <Download className="h-3.5 w-3.5" /> Export
              </Button>
              <Button size="sm" onClick={saveScript}>
                <BookmarkPlus className="h-3.5 w-3.5" /> Save Draft
              </Button>
            </>
          )
        }
      />

      {backendStatus && !backendStatus.integrations?.gemini && (
        <ConfigBanner missing={['GEMINI_API_KEY (in server/.env)']} compact />
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-4 h-fit">
          <CardHeader><CardTitle>Script Brief</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleGenerate} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="scr-topic">Topic *</Label>
                <Textarea
                  id="scr-topic"
                  rows={3}
                  placeholder="e.g., How to plan a full week of Instagram Reels in 60 minutes"
                  value={form.topic}
                  onChange={(e) => setForm({ ...form, topic: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="scr-type">Script Type</Label>
                <SelectNative
                  id="scr-type"
                  value={form.scriptType}
                  onChange={(e) => setForm({ ...form, scriptType: e.target.value })}
                >
                  {SCRIPT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </SelectNative>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="scr-framework">Storytelling Framework</Label>
                <SelectNative
                  id="scr-framework"
                  value={form.framework}
                  onChange={(e) => setForm({ ...form, framework: e.target.value })}
                >
                  {FRAMEWORKS.map((fw) => (
                    <option key={fw.value} value={fw.value}>{fw.label}</option>
                  ))}
                </SelectNative>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="scr-dur">Target Duration</Label>
                  <Input id="scr-dur" value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="scr-lang">Language</Label>
                  <Input id="scr-lang" value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="scr-tone">Tone</Label>
                <SelectNative id="scr-tone" value={form.tone} onChange={(e) => setForm({ ...form, tone: e.target.value })}>
                  {['Storytelling', 'Educational', 'Casual', 'Professional', 'Motivational', 'Funny', 'Emotional', 'Promotional'].map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </SelectNative>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="scr-aud">Audience</Label>
                <Input id="scr-aud" value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="scr-obj">Content Objective</Label>
                <Input id="scr-obj" value={form.objective} onChange={(e) => setForm({ ...form, objective: e.target.value })} />
              </div>
              <Button type="submit" className="w-full" size="lg" disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                {loading ? 'Writing Script...' : 'Generate Script'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="lg:col-span-8 space-y-4">
          {!script ? (
            <EmptyState
              icon={FileText}
              title="Structured script editor ready"
              description="Submit your script brief to generate an editable 7-section video script with speaking duration estimation."
            />
          ) : (
            <Card>
              <CardHeader className="flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
                <div className="flex-1 min-w-0">
                  <Input
                    value={script.title || ''}
                    onChange={(e) => setScript({ ...script, title: e.target.value })}
                    className="text-lg font-bold border-transparent bg-transparent px-0 focus-visible:ring-0 focus-visible:border-border"
                  />
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant="neutral">
                    <AlignLeft className="h-3 w-3" /> {words} words
                  </Badge>
                  <Badge variant="default">
                    <Clock className="h-3 w-3" /> ~{durationEstimate}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="p-5 space-y-5">
                {SECTION_LABELS.map((sec) => {
                  const val = script[sec.key];
                  const isRegen = regenSection === sec.key;
                  return (
                    <div key={sec.key} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label>{sec.label}</Label>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs"
                          disabled={Boolean(regenSection)}
                          onClick={() => handleRegenerateSection(sec.key)}
                        >
                          {isRegen ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3 w-3" />
                          )}
                          Regenerate
                        </Button>
                      </div>
                      {sec.isList ? (
                        <Textarea
                          rows={4}
                          value={Array.isArray(val) ? val.join('\n') : String(val || '')}
                          onChange={(e) =>
                            setScript({
                              ...script,
                              [sec.key]: e.target.value.split('\n'),
                            })
                          }
                        />
                      ) : (
                        <Textarea
                          rows={sec.key === 'mainContent' ? 6 : 3}
                          value={String(val || '')}
                          onChange={(e) => setScript({ ...script, [sec.key]: e.target.value })}
                        />
                      )}
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

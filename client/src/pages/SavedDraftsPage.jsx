import React, { useEffect, useState, useCallback } from 'react';
import {
  BookmarkCheck,
  Search,
  Copy,
  Files,
  Download,
  Trash2,
  Edit2,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader, EmptyState, ErrorState } from '@/components/shared/StateViews';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge, Skeleton } from '@/components/ui/Badge';
import { Input, Textarea, Label, SelectNative } from '@/components/ui/FormControls';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { api } from '@/services/api';
import { copyToClipboard, downloadTextFile } from '@/utils/exportUtils';
import { formatRelative } from '@/utils/formatters';

const TYPES = ['all', 'caption', 'hook', 'script', 'idea', 'chat', 'analysis', 'asset'];

export function SavedDraftsPage() {
  const [drafts, setDrafts] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState('newest');
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState({ title: '', plainText: '', projectId: '' });
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dRes, pRes] = await Promise.all([api.listDrafts(), api.listProjects().catch(() => ({ data: [] }))]);
      setDrafts(dRes.data || []);
      setProjects(pRes.data || []);
    } catch (err) {
      setError(err.message || 'Could not load saved drafts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openEdit = (draft) => {
    setEditing(draft);
    setEditForm({
      title: draft.title || '',
      plainText: draft.plainText || '',
      projectId: draft.projectId || '',
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    try {
      const res = await api.updateDraft(editing.id, {
        title: editForm.title,
        plainText: editForm.plainText,
        projectId: editForm.projectId || null,
      });
      setDrafts((prev) => prev.map((d) => (d.id === editing.id ? res.data : d)));
      setEditing(null);
      toast.success('Draft updated.');
    } catch (err) {
      toast.error(err.message || 'Update failed.');
    }
  };

  const handleDuplicate = async (id) => {
    try {
      const res = await api.duplicateDraft(id);
      setDrafts((prev) => [res.data, ...prev]);
      toast.success('Draft duplicated.');
    } catch (err) {
      toast.error(err.message || 'Could not duplicate draft.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.deleteDraft(deleteTarget);
      setDrafts((prev) => prev.filter((d) => d.id !== deleteTarget));
      toast.success('Draft deleted.');
    } catch (err) {
      toast.error(err.message || 'Delete failed.');
    } finally {
      setDeleteTarget(null);
    }
  };

  const filtered = drafts
    .filter((d) => {
      const matchesType = typeFilter === 'all' || d.type === typeFilter;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        d.title?.toLowerCase().includes(q) ||
        d.plainText?.toLowerCase().includes(q) ||
        (d.tags || []).some((t) => t.toLowerCase().includes(q));
      return matchesType && matchesSearch;
    })
    .sort((a, b) => {
      const da = a.updatedAt || '';
      const db = b.updatedAt || '';
      return sortOrder === 'newest' ? db.localeCompare(da) : da.localeCompare(db);
    });

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6 animate-fade-in">
      <PageHeader
        title="Saved Drafts"
        description="Your centralized content library for captions, hooks, scripts, ideas, and AI chat outputs."
      />

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
          <Input placeholder="Search drafts or tags..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
        <SelectNative value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="sm:w-40 capitalize">
          {TYPES.map((t) => <option key={t} value={t}>{t === 'all' ? 'All Types' : t}</option>)}
        </SelectNative>
        <SelectNative value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} className="sm:w-36">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </SelectNative>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}

      {loading ? (
        <div className="space-y-3">{[1, 2, 3].map((n) => <Skeleton key={n} className="h-28 rounded-xl" />)}</div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={BookmarkCheck}
          title="No saved drafts yet"
          description="Save outputs from AI Chat, Caption, Hook, Script, or Idea generators to build your reusable content library."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((draft) => (
            <Card key={draft.id} className="hover:border-accent/40">
              <CardContent className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="default" className="uppercase">{draft.type}</Badge>
                    {draft.platform && <Badge variant="neutral">{draft.platform}</Badge>}
                    <span className="text-xs text-text-muted">{formatRelative(draft.updatedAt)}</span>
                  </div>
                  <h3 className="text-base font-semibold text-text-primary truncate">{draft.title}</h3>
                  <p className="text-sm text-text-secondary line-clamp-2 whitespace-pre-wrap">{draft.plainText}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button variant="ghost" size="icon" onClick={async () => { await copyToClipboard(draft.plainText || ''); toast.success('Copied.'); }} aria-label="Copy draft">
                    <Copy className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => handleDuplicate(draft.id)} aria-label="Duplicate draft">
                    <Files className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => downloadTextFile(`${draft.title.replace(/\s+/g, '-')}.txt`, draft.plainText || '')} aria-label="Export draft">
                    <Download className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => openEdit(draft)} aria-label="Edit draft">
                    <Edit2 className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="hover:text-accent" onClick={() => setDeleteTarget(draft.id)} aria-label="Delete draft">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent title="Edit Saved Draft" className="max-w-xl">
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="dr-title">Title</Label>
              <Input id="dr-title" value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dr-proj">Move to Project</Label>
              <SelectNative id="dr-proj" value={editForm.projectId} onChange={(e) => setEditForm({ ...editForm, projectId: e.target.value })}>
                <option value="">Unassigned</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </SelectNative>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dr-body">Content</Label>
              <Textarea id="dr-body" rows={8} value={editForm.plainText} onChange={(e) => setEditForm({ ...editForm, plainText: e.target.value })} />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit">Save Changes</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete saved draft?"
        description="This draft will be permanently removed from your content library."
        confirmLabel="Delete"
        onConfirm={handleDelete}
      />
    </div>
  );
}

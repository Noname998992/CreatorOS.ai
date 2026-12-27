import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  Plus,
  Search,
  FolderKanban,
  Trash2,
  Edit2,
  Upload,
  Users,
  Calendar,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader, EmptyState, ErrorState } from '@/components/shared/StateViews';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge, Skeleton } from '@/components/ui/Badge';
import { Input, Textarea, Label, SelectNative } from '@/components/ui/FormControls';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { api } from '@/services/api';
import { formatShortDate } from '@/utils/formatters';

const STATUSES = ['Planning', 'In Progress', 'Review', 'Completed', 'Archived'];
const STATUS_BADGE = {
  Planning: 'neutral',
  'In Progress': 'default',
  Review: 'warning',
  Completed: 'success',
  Archived: 'neutral',
};

const EMPTY = {
  title: '',
  description: '',
  category: 'Series / Campaign',
  platform: 'Instagram',
  status: 'Planning',
  dueDate: '',
};

export function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [uploadingId, setUploadingId] = useState('');
  const fileInputRef = useRef(null);
  const uploadProjectRef = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.listProjects();
      setProjects(res.data || []);
    } catch (err) {
      setError(err.message || 'Could not load projects.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY);
    setDialogOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      title: p.title || '',
      description: p.description || '',
      category: p.category || '',
      platform: p.platform || 'Instagram',
      status: p.status || 'Planning',
      dueDate: p.dueDate || '',
    });
    setDialogOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (form.title.trim().length < 2) {
      toast.error('Project title is required.');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        const res = await api.updateProject(editing.id, {
          ...form,
          expectedVersion: editing.version,
        });
        setProjects((prev) => prev.map((p) => (p.id === editing.id ? res.data : p)));
        toast.success('Project updated.');
      } else {
        const res = await api.createProject(form);
        setProjects((prev) => [res.data, ...prev]);
        toast.success('Project created.');
      }
      setDialogOpen(false);
    } catch (err) {
      toast.error(err.message || 'Could not save project.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.deleteProject(deleteTarget);
      setProjects((prev) => prev.filter((p) => p.id !== deleteTarget));
      toast.success('Project deleted.');
    } catch (err) {
      toast.error(err.message || 'Delete failed.');
    } finally {
      setDeleteTarget(null);
    }
  };

  const triggerUpload = (projectId) => {
    uploadProjectRef.current = projectId;
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    const projectId = uploadProjectRef.current;
    e.target.value = '';
    if (!file || !projectId) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be smaller than 5 MB.');
      return;
    }
    setUploadingId(projectId);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('projectId', projectId);
      await api.uploadAsset(fd);
      toast.success('Asset uploaded to Firebase Storage.');
    } catch (err) {
      toast.error(err.message || 'Image upload failed.');
    } finally {
      setUploadingId('');
    }
  };

  const filtered = projects.filter((p) => {
    const matchesStatus = statusFilter === 'All' || p.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      p.title?.toLowerCase().includes(q) ||
      p.description?.toLowerCase().includes(q) ||
      p.category?.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6 animate-fade-in">
      <PageHeader
        title="My Projects"
        description="Manage content campaigns, track statuses, upload visual assets, and collaborate with teammates."
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> New Project
          </Button>
        }
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={handleFileChange}
      />

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
          <Input
            placeholder="Search projects..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <SelectNative
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="sm:w-48"
        >
          <option value="All">All Statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </SelectNative>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => <Skeleton key={n} className="h-48 rounded-xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects found"
          description="Create your first project to organize scripts, captions, visual assets, and collaborator invites."
          actionLabel="Create Project"
          onAction={openCreate}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => (
            <Card key={p.id} className="flex flex-col justify-between hover:border-accent/45">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <Badge variant={STATUS_BADGE[p.status] || 'neutral'}>{p.status}</Badge>
                  <div className="flex items-center gap-0.5">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => triggerUpload(p.id)}
                      disabled={uploadingId === p.id}
                      aria-label="Upload asset"
                    >
                      {uploadingId === p.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(p)} aria-label="Edit project">
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 hover:text-accent" onClick={() => setDeleteTarget(p.id)} aria-label="Delete project">
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                <CardTitle className="mt-2 line-clamp-1">{p.title}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-text-secondary line-clamp-2 min-h-[40px]">
                  {p.description || 'No description added yet.'}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-text-muted">
                  <span>{p.platform} · {p.category || 'General'}</span>
                  <div className="flex items-center gap-3">
                    {p.members?.length > 1 && (
                      <span className="inline-flex items-center gap-1 text-accent">
                        <Users className="h-3 w-3" /> {p.members.length}
                      </span>
                    )}
                    {p.dueDate && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" /> {formatShortDate(p.dueDate)}
                      </span>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent title={editing ? 'Edit Project' : 'Create New Project'}>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="pr-title">Project Title *</Label>
              <Input id="pr-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g., Q1 YouTube Documentary Series" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pr-desc">Description</Label>
              <Textarea id="pr-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="pr-plat">Platform</Label>
                <SelectNative id="pr-plat" value={form.platform} onChange={(e) => setForm({ ...form, platform: e.target.value })}>
                  {['Instagram', 'YouTube', 'LinkedIn', 'Facebook', 'X', 'Multi-platform'].map((p) => <option key={p} value={p}>{p}</option>)}
                </SelectNative>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pr-status">Status</Label>
                <SelectNative id="pr-status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </SelectNative>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="pr-cat">Category</Label>
                <Input id="pr-cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pr-due">Target Due Date</Label>
                <Input id="pr-due" type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Project'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete project?"
        description="Only the project owner can delete this project. This action cannot be undone."
        confirmLabel="Delete Project"
        onConfirm={handleDelete}
      />
    </div>
  );
}

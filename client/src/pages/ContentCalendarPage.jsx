import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  addDays,
  addMonths,
  subMonths,
  isSameMonth,
  isSameDay,
} from 'date-fns';
import { Plus, ChevronLeft, ChevronRight, Calendar as CalIcon, Trash2, Edit2, Info } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader, EmptyState, ErrorState } from '@/components/shared/StateViews';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge, Skeleton } from '@/components/ui/Badge';
import { Input, Textarea, Label, SelectNative } from '@/components/ui/FormControls';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { api } from '@/services/api';

const STATUS_VARIANTS = {
  Draft: 'neutral',
  Planned: 'warning',
  Published: 'success',
};

const EMPTY_FORM = {
  title: '',
  description: '',
  platform: 'Instagram',
  category: 'Reel / Short',
  status: 'Planned',
  scheduledAt: new Date().toISOString().slice(0, 16),
  reminderEnabled: false,
};

export function ContentCalendarPage() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [view, setView] = useState('month'); // month | week | day
  const [currentDate, setCurrentDate] = useState(new Date());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.listCalendar();
      setEntries(res.data || []);
    } catch (err) {
      setError(err.message || 'Could not load calendar entries.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = (datePreset = null) => {
    setEditing(null);
    const iso = datePreset ? `${format(datePreset, 'yyyy-MM-dd')}T10:00` : new Date().toISOString().slice(0, 16);
    setForm({ ...EMPTY_FORM, scheduledAt: iso });
    setDialogOpen(true);
  };

  const openEdit = (entry) => {
    setEditing(entry);
    setForm({
      title: entry.title || '',
      description: entry.description || '',
      platform: entry.platform || 'Instagram',
      category: entry.category || 'Reel / Short',
      status: entry.status || 'Planned',
      scheduledAt: entry.scheduledAt ? entry.scheduledAt.slice(0, 16) : new Date().toISOString().slice(0, 16),
      reminderEnabled: Boolean(entry.reminderEnabled),
    });
    setDialogOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (form.title.trim().length < 2) {
      toast.error('Please enter a title.');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        const res = await api.updateCalendarEntry(editing.id, form);
        setEntries((prev) => prev.map((en) => (en.id === editing.id ? res.data : en)));
        toast.success('Calendar entry updated.');
      } else {
        const res = await api.createCalendarEntry(form);
        setEntries((prev) => [...prev, res.data]);
        toast.success('Entry added to calendar.');
      }
      setDialogOpen(false);
    } catch (err) {
      toast.error(err.message || 'Could not save entry.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.deleteCalendarEntry(deleteTarget);
      setEntries((prev) => prev.filter((en) => en.id !== deleteTarget));
      toast.success('Entry removed.');
    } catch (err) {
      toast.error(err.message || 'Delete failed.');
    } finally {
      setDeleteTarget(null);
    }
  };

  const monthDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(currentDate));
    const end = endOfWeek(endOfMonth(currentDate));
    const days = [];
    let cursor = start;
    while (cursor <= end) {
      days.push(cursor);
      cursor = addDays(cursor, 1);
    }
    return days;
  }, [currentDate]);

  const weekDays = useMemo(() => {
    const start = startOfWeek(currentDate);
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [currentDate]);

  const entriesForDay = (day) =>
    entries.filter((entry) => entry.scheduledAt && isSameDay(new Date(entry.scheduledAt), day));

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6 animate-fade-in">
      <PageHeader
        title="Content Calendar"
        description="Plan, organize, and track your upcoming publishing schedule across platforms."
        actions={
          <Button onClick={() => openCreate()}>
            <Plus className="h-4 w-4" /> Schedule Entry
          </Button>
        }
      />

      <div className="flex items-start gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-xs text-text-secondary">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        <span>
          Calendar entries are for manual planning and tracking. CreatorOS.ai does <strong>not</strong> auto-publish posts to social media platforms without authorized platform API integrations.
        </span>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => setCurrentDate((d) => (view === 'month' ? subMonths(d, 1) : addDays(d, view === 'week' ? -7 : -1)))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-[160px] text-center text-sm font-semibold text-text-primary">
            {view === 'month'
              ? format(currentDate, 'MMMM yyyy')
              : view === 'week'
                ? `${format(weekDays[0], 'MMM d')} – ${format(weekDays[6], 'MMM d, yyyy')}`
                : format(currentDate, 'EEEE, MMM d, yyyy')}
          </span>
          <Button variant="outline" size="icon" onClick={() => setCurrentDate((d) => (view === 'month' ? addMonths(d, 1) : addDays(d, view === 'week' ? 7 : 1)))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setCurrentDate(new Date())}>Today</Button>
        </div>

        <div className="flex rounded-lg border border-border bg-surface p-0.5">
          {['month', 'week', 'day'].map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                view === v ? 'bg-accent text-white' : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}

      {loading ? (
        <Skeleton className="h-[460px] w-full rounded-xl" />
      ) : view === 'month' ? (
        <Card className="overflow-hidden">
          <div className="grid grid-cols-7 border-b border-border bg-surface text-center text-[11px] font-semibold uppercase tracking-wider text-text-muted">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-2.5">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-y divide-border">
            {monthDays.map((day) => {
              const dayItems = entriesForDay(day);
              const isToday = isSameDay(day, new Date());
              const inMonth = isSameMonth(day, currentDate);
              return (
                <div
                  key={day.toISOString()}
                  className={`min-h-[108px] p-1.5 transition-colors hover:bg-surface/60 ${
                    inMonth ? 'bg-card' : 'bg-background/60 opacity-55'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ${
                        isToday ? 'bg-accent text-white' : 'text-text-secondary'
                      }`}
                    >
                      {format(day, 'd')}
                    </span>
                    <button
                      onClick={() => openCreate(day)}
                      className="opacity-0 hover:opacity-100 focus:opacity-100 rounded p-0.5 text-text-muted hover:text-accent"
                      aria-label={`Add entry on ${format(day, 'MMM d')}`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="space-y-1">
                    {dayItems.slice(0, 3).map((item) => (
                      <button
                        key={item.id}
                        onClick={() => openEdit(item)}
                        className="w-full truncate rounded bg-accent/15 px-1.5 py-0.5 text-left text-[11px] font-medium text-text-primary border border-accent/30 hover:bg-accent/25"
                      >
                        {item.title}
                      </button>
                    ))}
                    {dayItems.length > 3 && (
                      <p className="text-[10px] text-text-muted pl-1">+{dayItems.length - 3} more</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      ) : view === 'week' ? (
        <div className="grid gap-3 md:grid-cols-7">
          {weekDays.map((day) => {
            const dayItems = entriesForDay(day);
            return (
              <Card key={day.toISOString()} className="min-h-[260px]">
                <CardContent className="p-3 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <div>
                      <p className="text-[11px] uppercase text-text-muted">{format(day, 'EEE')}</p>
                      <p className="text-sm font-bold text-text-primary">{format(day, 'MMM d')}</p>
                    </div>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openCreate(day)}>
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  {dayItems.length === 0 ? (
                    <p className="text-xs text-text-muted pt-2">Open slot</p>
                  ) : (
                    dayItems.map((entry) => (
                      <div key={entry.id} className="rounded-lg border border-border bg-surface p-2 space-y-1">
                        <p className="text-xs font-semibold text-text-primary truncate">{entry.title}</p>
                        <div className="flex items-center justify-between gap-1">
                          <Badge variant={STATUS_VARIANTS[entry.status] || 'neutral'}>{entry.status}</Badge>
                          <button onClick={() => openEdit(entry)} className="text-text-muted hover:text-accent">
                            <Edit2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          {entriesForDay(currentDate).length === 0 ? (
            <EmptyState
              icon={CalIcon}
              title={`Nothing scheduled for ${format(currentDate, 'MMM d, yyyy')}`}
              description="Add a planned Reel, YouTube video, or carousel entry to organize this day."
              actionLabel="Add Entry"
              onAction={() => openCreate(currentDate)}
            />
          ) : (
            entriesForDay(currentDate).map((entry) => (
              <Card key={entry.id}>
                <CardContent className="p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <Badge variant={STATUS_VARIANTS[entry.status] || 'neutral'}>{entry.status}</Badge>
                      <Badge variant="default">{entry.platform}</Badge>
                      <span className="text-xs text-text-muted">{entry.category}</span>
                    </div>
                    <h3 className="text-base font-semibold text-text-primary">{entry.title}</h3>
                    {entry.description && <p className="text-sm text-text-secondary mt-1">{entry.description}</p>}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button variant="ghost" size="icon" onClick={() => openEdit(entry)}><Edit2 className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" className="hover:text-accent" onClick={() => setDeleteTarget(entry.id)}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Create/Edit Modal */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent title={editing ? 'Edit Calendar Entry' : 'Schedule Content Entry'}>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cal-title">Title *</Label>
              <Input id="cal-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g., AI Tools Carousel #12" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cal-desc">Description / Notes</Label>
              <Textarea id="cal-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="cal-plat">Platform</Label>
                <SelectNative id="cal-plat" value={form.platform} onChange={(e) => setForm({ ...form, platform: e.target.value })}>
                  {['Instagram', 'YouTube', 'LinkedIn', 'Facebook', 'X'].map((p) => <option key={p} value={p}>{p}</option>)}
                </SelectNative>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cal-status">Status</Label>
                <SelectNative id="cal-status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  {['Draft', 'Planned', 'Published'].map((s) => <option key={s} value={s}>{s}</option>)}
                </SelectNative>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="cal-cat">Category</Label>
                <Input id="cal-cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cal-dt">Date &amp; Time</Label>
                <Input id="cal-dt" type="datetime-local" value={form.scheduledAt} onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })} />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs text-text-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={form.reminderEnabled}
                onChange={(e) => setForm({ ...form, reminderEnabled: e.target.checked })}
                className="accent-[#E50914]"
              />
              Enable in-app reminder flag
            </label>
            <div className="flex items-center justify-between pt-2">
              {editing ? (
                <Button type="button" variant="destructive" size="sm" onClick={() => { setDialogOpen(false); setDeleteTarget(editing.id); }}>
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </Button>
              ) : <span />}
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Entry'}</Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Remove calendar entry?"
        description="This entry will be permanently deleted from your content schedule."
        confirmLabel="Delete"
        onConfirm={handleDelete}
      />
    </div>
  );
}

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { collection, query, where, orderBy, limit, onSnapshot } from 'firebase/firestore';
import { Users, Send, UserPlus, Check, X, Trash2, MessageSquare, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader, EmptyState, ErrorState } from '@/components/shared/StateViews';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge, Skeleton } from '@/components/ui/Badge';
import { Input, Label, SelectNative } from '@/components/ui/FormControls';
import { db } from '@/services/firebase';
import { api } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { formatRelative } from '@/utils/formatters';

export function CollaborationPage() {
  const { user } = useAuth();
  const [projects, setProjects] = useState([]);
  const [sentInvites, setSentInvites] = useState([]);
  const [receivedInvites, setReceivedInvites] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [messages, setMessages] = useState([]);
  const [msgText, setMsgText] = useState('');
  const [inviteForm, setInviteForm] = useState({ projectId: '', inviteeEmail: '', role: 'editor' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [inviting, setInviting] = useState(false);
  const [sendingMsg, setSendingMsg] = useState(false);
  const chatEndRef = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.listCollaborations();
      const projs = res.data?.projects || [];
      setProjects(projs);
      setSentInvites(res.data?.sentInvitations || []);
      setReceivedInvites(res.data?.receivedInvitations || []);
      if (projs.length > 0 && !selectedProjectId) {
        setSelectedProjectId(projs[0].id);
        setInviteForm((prev) => ({ ...prev, projectId: projs[0].id }));
      }
    } catch (err) {
      setError(err.message || 'Could not load collaborations.');
    } finally {
      setLoading(false);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    load();
  }, [load]);

  // Real-time Firestore listener for shared project messages (with API fallback)
  useEffect(() => {
    if (!selectedProjectId) {
      setMessages([]);
      return undefined;
    }

    if (db) {
      const q = query(
        collection(db, 'collaborationMessages'),
        where('projectId', '==', selectedProjectId),
        orderBy('createdAt', 'asc'),
        limit(120)
      );
      const unsub = onSnapshot(
        q,
        (snap) => {
          setMessages(
            snap.docs.map((d) => ({
              id: d.id,
              ...d.data(),
              createdAt: d.data().createdAt?.toDate?.()?.toISOString() || d.data().createdAt,
            }))
          );
          setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
        },
        () => {
          api.listProjectMessages(selectedProjectId).then((r) => setMessages(r.data || [])).catch(() => {});
        }
      );
      return () => unsub();
    }

    api.listProjectMessages(selectedProjectId).then((r) => setMessages(r.data || [])).catch(() => {});
    return undefined;
  }, [selectedProjectId]);

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!inviteForm.projectId || !inviteForm.inviteeEmail.trim()) {
      toast.error('Select a project and enter collaborator email.');
      return;
    }
    setInviting(true);
    try {
      const res = await api.inviteCollaborator(inviteForm);
      setSentInvites((prev) => [res.data, ...prev]);
      setInviteForm((prev) => ({ ...prev, inviteeEmail: '' }));
      toast.success('Invitation sent.');
    } catch (err) {
      toast.error(err.message || 'Could not send invite.');
    } finally {
      setInviting(false);
    }
  };

  const handleRespond = async (id, status) => {
    try {
      await api.respondInvite(id, status);
      toast.success(`Invitation ${status}.`);
      load();
    } catch (err) {
      toast.error(err.message || 'Action failed.');
    }
  };

  const handleRemoveMember = async (projectId, memberUid) => {
    try {
      await api.removeMember(projectId, memberUid);
      toast.success('Member removed.');
      load();
    } catch (err) {
      toast.error(err.message || 'Could not remove member.');
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!selectedProjectId || !msgText.trim()) return;
    setSendingMsg(true);
    try {
      const res = await api.sendProjectMessage({
        projectId: selectedProjectId,
        text: msgText.trim(),
      });
      setMsgText('');
      if (!db && res.data) {
        setMessages((prev) => [...prev, res.data]);
      }
    } catch (err) {
      toast.error(err.message || 'Message failed.');
    } finally {
      setSendingMsg(false);
    }
  };

  const selectedProject = projects.find((p) => p.id === selectedProjectId);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6 animate-fade-in">
      <PageHeader
        title="Collaboration"
        description="Invite teammates, manage project roles, and message in real time via Firestore sync."
      />

      {error && <ErrorState message={error} onRetry={load} />}

      {/* Pending Received Invitations */}
      {receivedInvites.filter((i) => i.status === 'pending').length > 0 && (
        <Card className="border-accent/40">
          <CardHeader><CardTitle className="text-sm">Pending Invitations</CardTitle></CardHeader>
          <CardContent className="space-y-2.5">
            {receivedInvites
              .filter((i) => i.status === 'pending')
              .map((inv) => (
                <div key={inv.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface p-3">
                  <div>
                    <p className="text-sm font-semibold text-text-primary">{inv.projectTitle}</p>
                    <p className="text-xs text-text-muted">Invited by {inv.inviterEmail} as {inv.role}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => handleRespond(inv.id, 'accepted')}>
                      <Check className="h-3.5 w-3.5" /> Accept
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => handleRespond(inv.id, 'rejected')}>
                      <X className="h-3.5 w-3.5" /> Decline
                    </Button>
                  </div>
                </div>
              ))}
          </CardContent>
        </Card>
      )}

      {loading ? (
        <Skeleton className="h-80 rounded-xl" />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Invite + Members */}
          <div className="lg:col-span-5 space-y-5">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <UserPlus className="h-4 w-4 text-accent" /> Invite Collaborator
                </CardTitle>
                <CardDescription>Share a project with another creator by email</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleInvite} className="space-y-3.5">
                  <div className="space-y-1.5">
                    <Label htmlFor="col-proj">Project</Label>
                    <SelectNative
                      id="col-proj"
                      value={inviteForm.projectId}
                      onChange={(e) => setInviteForm({ ...inviteForm, projectId: e.target.value })}
                    >
                      <option value="">Select project...</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>{p.title}</option>
                      ))}
                    </SelectNative>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="col-email">Collaborator Email</Label>
                    <Input
                      id="col-email"
                      type="email"
                      placeholder="teammate@example.com"
                      value={inviteForm.inviteeEmail}
                      onChange={(e) => setInviteForm({ ...inviteForm, inviteeEmail: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="col-role">Role</Label>
                    <SelectNative
                      id="col-role"
                      value={inviteForm.role}
                      onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })}
                    >
                      <option value="editor">Editor (can edit project)</option>
                      <option value="viewer">Viewer (read &amp; message)</option>
                    </SelectNative>
                  </div>
                  <Button type="submit" className="w-full" disabled={inviting || projects.length === 0}>
                    {inviting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Send Invitation'}
                  </Button>
                </form>
              </CardContent>
            </Card>

            {selectedProject && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Users className="h-4 w-4 text-accent" /> Members — {selectedProject.title}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {(selectedProject.members || []).map((m) => (
                    <div key={m.uid} className="flex items-center justify-between rounded-lg border border-border bg-surface px-3 py-2 text-sm">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-text-primary">{m.email || m.uid}</p>
                        <p className="text-xs text-text-muted capitalize">{m.role}</p>
                      </div>
                      {selectedProject.ownerId === user?.uid && m.uid !== selectedProject.ownerId && (
                        <button
                          onClick={() => handleRemoveMember(selectedProject.id, m.uid)}
                          className="p-1 text-text-muted hover:text-accent"
                          aria-label="Remove collaborator"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {sentInvites.length > 0 && (
              <Card>
                <CardHeader><CardTitle className="text-sm">Sent Invitations</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  {sentInvites.slice(0, 6).map((inv) => (
                    <div key={inv.id} className="flex items-center justify-between text-xs border-b border-border/50 pb-2 last:border-0">
                      <div className="min-w-0">
                        <p className="font-medium text-text-primary truncate">{inv.inviteeEmail}</p>
                        <p className="text-text-muted truncate">{inv.projectTitle}</p>
                      </div>
                      <Badge variant={inv.status === 'accepted' ? 'success' : inv.status === 'rejected' ? 'danger' : 'warning'}>
                        {inv.status}
                      </Badge>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>

          {/* Real-Time Project Messaging */}
          <Card className="lg:col-span-7 flex flex-col min-h-[520px]">
            <CardHeader className="border-b border-border flex-row items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <MessageSquare className="h-4 w-4 text-accent" /> Shared Project Chat
                </CardTitle>
                <CardDescription>Real-time synchronized via Firestore listeners</CardDescription>
              </div>
              <SelectNative
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="w-48 h-9 text-xs"
              >
                {projects.length === 0 ? (
                  <option value="">No projects</option>
                ) : (
                  projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)
                )}
              </SelectNative>
            </CardHeader>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[380px]">
              {!selectedProjectId ? (
                <EmptyState
                  icon={MessageSquare}
                  title="Select or create a project"
                  description="Once you have a project, invite teammates and collaborate here in real time."
                />
              ) : messages.length === 0 ? (
                <p className="py-12 text-center text-sm text-text-muted">
                  No messages yet. Start the discussion with your team!
                </p>
              ) : (
                messages.map((m) => {
                  const mine = m.senderUid === user?.uid;
                  return (
                    <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                      <span className="mb-1 text-[10px] text-text-muted">
                        {mine ? 'You' : m.senderName || m.senderEmail} · {formatRelative(m.createdAt)}
                      </span>
                      <div
                        className={`max-w-[80%] rounded-xl px-3.5 py-2 text-sm ${
                          mine ? 'bg-accent text-white' : 'bg-elevated border border-border text-text-primary'
                        }`}
                      >
                        {m.text}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={chatEndRef} />
            </div>

            <form onSubmit={handleSendMessage} className="border-t border-border p-3 flex gap-2">
              <Input
                value={msgText}
                onChange={(e) => setMsgText(e.target.value)}
                placeholder="Write a message to collaborators..."
                disabled={!selectedProjectId || sendingMsg}
              />
              <Button type="submit" disabled={!selectedProjectId || !msgText.trim() || sendingMsg}>
                {sendingMsg ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}

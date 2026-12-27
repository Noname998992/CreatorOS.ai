import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Palette, Shield, Lock, Upload, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/StateViews';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Textarea, Label, SelectNative } from '@/components/ui/FormControls';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { api } from '@/services/api';
import { getInitials, mapFirebaseAuthError } from '@/utils/formatters';

export function SettingsPage() {
  const { user, profile, refreshProfile, logout, changePassword, resetPassword } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const fileRef = useRef(null);

  const [form, setForm] = useState({
    displayName: profile?.displayName || user?.displayName || '',
    niche: profile?.niche || '',
    bio: profile?.bio || '',
    language: profile?.preferences?.language || 'English',
    defaultPlatform: profile?.preferences?.defaultPlatform || 'Instagram',
    defaultTone: profile?.preferences?.defaultTone || 'Casual',
    notificationsEnabled: profile?.preferences?.notificationsEnabled ?? true,
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pwForm, setPwForm] = useState({ current: '', next: '' });
  const [changingPw, setChangingPw] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateMe({
        displayName: form.displayName,
        niche: form.niche,
        bio: form.bio,
        preferences: {
          theme,
          language: form.language,
          defaultPlatform: form.defaultPlatform,
          defaultTone: form.defaultTone,
          notificationsEnabled: form.notificationsEnabled,
        },
      });
      await refreshProfile();
      toast.success('Profile & preferences saved.');
    } catch (err) {
      toast.error(err.message || 'Could not save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Profile image must be under 5 MB.');
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.uploadAsset(fd);
      if (res.data?.url) {
        await api.updateMe({ photoURL: res.data.url });
        await refreshProfile();
        toast.success('Profile picture updated.');
      }
    } catch (err) {
      toast.error(err.message || 'Avatar upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (pwForm.next.length < 8) {
      toast.error('New password must be at least 8 characters.');
      return;
    }
    setChangingPw(true);
    try {
      await changePassword(pwForm.current, pwForm.next);
      setPwForm({ current: '', next: '' });
      toast.success('Password updated successfully.');
    } catch (err) {
      toast.error(mapFirebaseAuthError(err));
    } finally {
      setChangingPw(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      await api.deleteMe();
      await logout();
      toast.success('Account deleted.');
      navigate('/');
    } catch (err) {
      toast.error(err.message || 'Failed to delete account.');
    } finally {
      setDeleting(false);
      setDeleteOpen(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 lg:px-8 space-y-6 animate-fade-in">
      <PageHeader title="Settings" description="Manage your creator profile, workspace theme, preferences, and account security." />

      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleAvatarUpload} />

      {/* Profile Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <User className="h-4 w-4 text-accent" /> Profile Information
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mb-5 flex items-center gap-4">
            {profile?.photoURL ? (
              <img src={profile.photoURL} alt={form.displayName} className="h-16 w-16 rounded-full object-cover border border-border" />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-accent text-xl font-bold text-white">
                {getInitials(form.displayName, user?.email)}
              </div>
            )}
            <div>
              <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={uploading}>
                {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                Upload Avatar
              </Button>
              <p className="mt-1 text-xs text-text-muted">JPEG, PNG, or WEBP · max 5 MB</p>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="set-name">Display Name</Label>
                <Input id="set-name" value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="set-email">Email Address</Label>
                <Input id="set-email" value={user?.email || ''} disabled className="opacity-70" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="set-niche">Creator Niche</Label>
              <Input id="set-niche" placeholder="e.g., AI Tutorials & Tech Reviews" value={form.niche} onChange={(e) => setForm({ ...form, niche: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="set-bio">Bio</Label>
              <Textarea id="set-bio" rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
            </div>

            <div className="pt-3 border-t border-border">
              <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-text-primary">
                <Palette className="h-4 w-4 text-accent" /> Preferences
              </p>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor="set-theme">Theme</Label>
                  <SelectNative id="set-theme" value={theme} onChange={(e) => setTheme(e.target.value)}>
                    <option value="dark">Obsidian Dark</option>
                    <option value="light">Light Mode</option>
                  </SelectNative>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-lang">Language</Label>
                  <Input id="set-lang" value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-plat">Default Platform</Label>
                  <SelectNative id="set-plat" value={form.defaultPlatform} onChange={(e) => setForm({ ...form, defaultPlatform: e.target.value })}>
                    {['Instagram', 'YouTube', 'LinkedIn', 'Facebook', 'X'].map((p) => <option key={p} value={p}>{p}</option>)}
                  </SelectNative>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-tone">Default Tone</Label>
                  <SelectNative id="set-tone" value={form.defaultTone} onChange={(e) => setForm({ ...form, defaultTone: e.target.value })}>
                    {['Casual', 'Professional', 'Storytelling', 'Educational', 'Motivational', 'Funny'].map((t) => <option key={t} value={t}>{t}</option>)}
                  </SelectNative>
                </div>
              </div>
            </div>

            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save Profile & Preferences'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Account Security */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Lock className="h-4 w-4 text-accent" /> Password &amp; Security
          </CardTitle>
          <CardDescription>Update your password via Firebase Authentication.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handlePasswordChange} className="grid gap-3 sm:grid-cols-3">
            <Input
              type="password"
              placeholder="Current password"
              value={pwForm.current}
              onChange={(e) => setPwForm({ ...pwForm, current: e.target.value })}
            />
            <Input
              type="password"
              placeholder="New password (min 8)"
              value={pwForm.next}
              onChange={(e) => setPwForm({ ...pwForm, next: e.target.value })}
            />
            <Button type="submit" variant="outline" disabled={changingPw || !pwForm.current || !pwForm.next}>
              {changingPw ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Update Password'}
            </Button>
          </form>
          <button
            type="button"
            onClick={async () => {
              if (!user?.email) return;
              await resetPassword(user.email).then(() => toast.success('Reset email sent.')).catch((e) => toast.error(e.message));
            }}
            className="text-xs font-medium text-accent hover:underline"
          >
            Send password reset email instead
          </button>
        </CardContent>
      </Card>

      {/* Privacy & Danger Zone */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Shield className="h-4 w-4 text-accent" /> Privacy &amp; Data
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-text-secondary">
          <p>
            Your drafts, conversations, projects, and calendar entries are stored under your isolated Firebase UID. AI requests are routed server-side through the Express backend so your credentials remain protected.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-500/30 bg-red-500/5 p-4">
            <div>
              <p className="font-semibold text-text-primary">Delete Account</p>
              <p className="text-xs text-text-muted">Permanently remove your profile and all personal workspace data.</p>
            </div>
            <Button variant="destructive" size="sm" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="h-3.5 w-3.5" /> Delete Account
            </Button>
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Permanently delete your account?"
        description="This action irreversibly deletes your Firebase user account, drafts, projects, conversations, and calendar entries."
        confirmLabel="Yes, Delete Forever"
        loading={deleting}
        onConfirm={handleDeleteAccount}
      />
    </div>
  );
}

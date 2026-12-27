import React, { useState, useEffect } from 'react';
import { NavLink, Link, Outlet, useNavigate } from 'react-router-dom';
import * as Tooltip from '@radix-ui/react-tooltip';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  LayoutDashboard,
  Sparkles,
  MessageSquare,
  Type,
  Zap,
  FileText,
  Lightbulb,
  Gauge,
  Calendar,
  FolderKanban,
  BookmarkCheck,
  BarChart3,
  Users,
  Settings,
  ShieldCheck,
  Search,
  Bell,
  HelpCircle,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  CheckCheck,
  Trash2,
} from 'lucide-react';
import { Logo } from '@/components/shared/Logo';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { GlobalSearchModal } from '@/components/layout/GlobalSearchModal';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useNotifications } from '@/contexts/NotificationsContext';
import { getInitials, formatRelative } from '@/utils/formatters';
import { toast } from 'sonner';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/ai-studio', label: 'AI Studio', icon: Sparkles },
  { to: '/ai-chat', label: 'AI Chat', icon: MessageSquare },
  { to: '/captions', label: 'Caption Generator', icon: Type },
  { to: '/hooks', label: 'Hook Generator', icon: Zap },
  { to: '/scripts', label: 'Script Generator', icon: FileText },
  { to: '/ideas', label: 'Content Ideas', icon: Lightbulb },
  { to: '/analyzer', label: 'Engagement Analyzer', icon: Gauge },
  { to: '/calendar', label: 'Content Calendar', icon: Calendar },
  { to: '/projects', label: 'My Projects', icon: FolderKanban },
  { to: '/drafts', label: 'Saved Drafts', icon: BookmarkCheck },
  { to: '/reports', label: 'Creator Reports', icon: BarChart3 },
  { to: '/collaboration', label: 'Collaboration', icon: Users },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const { user, profile, isAdmin, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { notifications, unreadCount, markRead, markAllRead, removeNotification } = useNotifications();
  const navigate = useNavigate();

  // Keyboard shortcut Cmd/Ctrl + K for global search
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleLogout = async () => {
    try {
      await logout();
      toast.success('Signed out successfully.');
      navigate('/login');
    } catch {
      toast.error('Failed to sign out.');
    }
  };

  const navItems = isAdmin
    ? [...NAV_ITEMS, { to: '/admin', label: 'Admin Dashboard', icon: ShieldCheck }]
    : NAV_ITEMS;

  const displayName = profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Creator';
  const email = user?.email || profile?.email || '';

  const renderNavLink = (item, isCollapsed) => {
    const Icon = item.icon;
    const linkEl = (
      <NavLink
        key={item.to}
        to={item.to}
        onClick={() => setMobileOpen(false)}
        className={({ isActive }) =>
          `group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-150 ${
            isActive
              ? 'bg-accent/15 text-text-primary'
              : 'text-text-secondary hover:bg-elevated hover:text-text-primary'
          } ${isCollapsed ? 'justify-center px-2' : ''}`
        }
      >
        {({ isActive }) => (
          <>
            {isActive && (
              <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-accent" />
            )}
            <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-accent' : 'text-text-muted group-hover:text-text-primary'}`} />
            {!isCollapsed && <span className="truncate">{item.label}</span>}
          </>
        )}
      </NavLink>
    );

    if (!isCollapsed) return linkEl;
    return (
      <Tooltip.Root key={item.to} delayDuration={150}>
        <Tooltip.Trigger asChild>{linkEl}</Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content
            side="right"
            sideOffset={10}
            className="z-50 rounded-md border border-border bg-elevated px-2.5 py-1.5 text-xs font-medium text-text-primary shadow-lg"
          >
            {item.label}
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    );
  };

  return (
    <Tooltip.Provider>
      <div className="flex min-h-screen bg-background text-text-primary">
        {/* Desktop Sidebar */}
        <aside
          className={`hidden md:flex flex-col shrink-0 border-r border-border bg-surface sticky top-0 h-screen transition-all duration-200 ${
            collapsed ? 'w-[68px]' : 'w-[248px]'
          }`}
        >
          <div className={`flex h-16 items-center border-b border-border px-4 ${collapsed ? 'justify-center px-2' : 'justify-between'}`}>
            <Link to="/dashboard" aria-label="CreatorOS.ai Dashboard">
              <Logo collapsed={collapsed} size="sm" />
            </Link>
            {!collapsed && (
              <button
                onClick={() => setCollapsed(true)}
                className="rounded-md p-1.5 text-text-muted hover:bg-elevated hover:text-text-primary"
                aria-label="Collapse sidebar"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            )}
          </div>

          <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5" aria-label="Workspace navigation">
            {navItems.map((item) => renderNavLink(item, collapsed))}
          </nav>

          {collapsed && (
            <div className="border-t border-border p-2 flex justify-center">
              <button
                onClick={() => setCollapsed(false)}
                className="rounded-md p-2 text-text-muted hover:bg-elevated hover:text-text-primary"
                aria-label="Expand sidebar"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            </div>
          )}
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            <div
              className="fixed inset-0 bg-black/70 backdrop-blur-sm"
              onClick={() => setMobileOpen(false)}
            />
            <aside className="fixed left-0 top-0 bottom-0 w-72 border-r border-border bg-surface flex flex-col z-50">
              <div className="flex h-16 items-center justify-between border-b border-border px-4">
                <Logo size="sm" />
                <button
                  onClick={() => setMobileOpen(false)}
                  className="rounded-md p-1.5 text-text-muted hover:bg-elevated"
                  aria-label="Close navigation menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
                {navItems.map((item) => renderNavLink(item, false))}
              </nav>
            </aside>
          </div>
        )}

        {/* Main Content Area */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Navigation Bar */}
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-surface/90 backdrop-blur-md px-4 lg:px-6">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setMobileOpen(true)}
                className="md:hidden rounded-md p-2 text-text-secondary hover:bg-elevated"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <button
                onClick={() => setSearchOpen(true)}
                className="flex h-9 w-full max-w-[340px] items-center gap-2 rounded-lg border border-border bg-background px-3 text-sm text-text-muted transition-colors hover:border-accent/50"
              >
                <Search className="h-4 w-4 shrink-0" />
                <span className="truncate flex-1 text-left">Search workspace...</span>
                <kbd className="hidden sm:inline-block rounded border border-border bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-text-muted">
                  ⌘K
                </kbd>
              </button>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleTheme}
                aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </Button>

              <Button
                variant="ghost"
                size="icon"
                onClick={() => setHelpOpen(true)}
                aria-label="Help and support"
              >
                <HelpCircle className="h-4 w-4" />
              </Button>

              {/* Notifications Popover */}
              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
                    <Bell className="h-4 w-4" />
                    {unreadCount > 0 && (
                      <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-white">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </Button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="end"
                    sideOffset={8}
                    className="z-50 w-80 sm:w-96 rounded-xl border border-border bg-card p-2 shadow-2xl"
                  >
                    <div className="flex items-center justify-between px-2.5 py-2 border-b border-border">
                      <span className="text-sm font-semibold text-text-primary">Notifications</span>
                      {unreadCount > 0 && (
                        <button
                          onClick={markAllRead}
                          className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                        >
                          <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-border/60">
                      {notifications.length === 0 ? (
                        <p className="px-3 py-8 text-center text-xs text-text-muted">
                          You&apos;re all caught up. Real-time alerts appear here.
                        </p>
                      ) : (
                        notifications.slice(0, 12).map((n) => (
                          <div
                            key={n.id}
                            className={`flex items-start justify-between gap-2 px-3 py-2.5 ${
                              n.read ? 'opacity-70' : 'bg-accent/5'
                            }`}
                          >
                            <button
                              onClick={() => {
                                if (!n.read) markRead(n.id).catch(() => {});
                                if (n.link) navigate(n.link);
                              }}
                              className="text-left min-w-0 flex-1"
                            >
                              <p className="text-xs font-semibold text-text-primary truncate">{n.title}</p>
                              <p className="mt-0.5 text-xs text-text-secondary line-clamp-2">{n.message}</p>
                              <p className="mt-1 text-[10px] text-text-muted">{formatRelative(n.createdAt)}</p>
                            </button>
                            <button
                              onClick={() => removeNotification(n.id).catch(() => {})}
                              className="p-1 text-text-muted hover:text-accent"
                              aria-label="Delete notification"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>

              {/* User Profile Menu */}
              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <button
                    className="flex items-center gap-2 rounded-full border border-border bg-elevated p-0.5 pr-2.5 transition-colors hover:border-accent/50"
                    aria-label="User menu"
                  >
                    {profile?.photoURL ? (
                      <img
                        src={profile.photoURL}
                        alt={displayName}
                        className="h-8 w-8 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-xs font-bold text-white">
                        {getInitials(displayName, email)}
                      </div>
                    )}
                    <span className="hidden sm:inline max-w-[110px] truncate text-xs font-medium text-text-primary">
                      {displayName}
                    </span>
                  </button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="end"
                    sideOffset={8}
                    className="z-50 w-56 rounded-xl border border-border bg-card p-1.5 shadow-2xl"
                  >
                    <div className="px-2.5 py-2 border-b border-border mb-1">
                      <p className="text-sm font-semibold text-text-primary truncate">{displayName}</p>
                      <p className="text-xs text-text-muted truncate">{email}</p>
                    </div>
                    <DropdownMenu.Item
                      onSelect={() => navigate('/settings')}
                      className="flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm text-text-secondary outline-none hover:bg-elevated hover:text-text-primary"
                    >
                      <Settings className="h-4 w-4" /> Profile & Settings
                    </DropdownMenu.Item>
                    {isAdmin && (
                      <DropdownMenu.Item
                        onSelect={() => navigate('/admin')}
                        className="flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm text-accent outline-none hover:bg-accent/10"
                      >
                        <ShieldCheck className="h-4 w-4" /> Admin Dashboard
                      </DropdownMenu.Item>
                    )}
                    <DropdownMenu.Separator className="my-1 h-px bg-border" />
                    <DropdownMenu.Item
                      onSelect={handleLogout}
                      className="flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm text-red-400 outline-none hover:bg-red-500/10"
                    >
                      <LogOut className="h-4 w-4" /> Sign Out
                    </DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            </div>
          </header>

          {/* Route Outlet */}
          <main className="flex-1 min-w-0">
            <Outlet />
          </main>
        </div>

        <GlobalSearchModal open={searchOpen} onOpenChange={setSearchOpen} />

        <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
          <DialogContent
            title="CreatorOS.ai Support"
            description="Quick keyboard shortcuts and workspace guidance."
          >
            <div className="space-y-4 text-sm text-text-secondary">
              <div className="rounded-lg border border-border bg-surface p-3.5 space-y-2">
                <p className="font-semibold text-text-primary">Keyboard Shortcuts</p>
                <div className="flex justify-between">
                  <span>Global Search</span>
                  <kbd className="rounded border border-border bg-elevated px-2 py-0.5 font-mono text-xs">Ctrl / ⌘ + K</kbd>
                </div>
                <div className="flex justify-between">
                  <span>Send AI Chat Message</span>
                  <kbd className="rounded border border-border bg-elevated px-2 py-0.5 font-mono text-xs">Enter</kbd>
                </div>
                <div className="flex justify-between">
                  <span>New Line in Composer</span>
                  <kbd className="rounded border border-border bg-elevated px-2 py-0.5 font-mono text-xs">Shift + Enter</kbd>
                </div>
              </div>
              <p>
                All AI generations are proxied securely through the Express backend using your configured <code className="font-mono text-text-primary">GEMINI_API_KEY</code>. Your drafts, projects, and chats remain isolated inside your Firebase account.
              </p>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </Tooltip.Provider>
  );
}

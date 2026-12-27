import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { AuthProvider } from '@/contexts/AuthContext';
import { NotificationsProvider } from '@/contexts/NotificationsContext';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { ProtectedRoute } from '@/components/shared/ProtectedRoute';
import { AppLayout } from '@/layouts/AppLayout';
import { Skeleton } from '@/components/ui/Badge';

// Eager public pages for instant first paint
import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage';

// Lazy-loaded authenticated workspace pages (code splitting)
const DashboardPage = lazy(() => import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const AIStudioPage = lazy(() => import('@/pages/AIStudioPage').then((m) => ({ default: m.AIStudioPage })));
const AIChatPage = lazy(() => import('@/pages/AIChatPage').then((m) => ({ default: m.AIChatPage })));
const CaptionGeneratorPage = lazy(() => import('@/pages/CaptionGeneratorPage').then((m) => ({ default: m.CaptionGeneratorPage })));
const HookGeneratorPage = lazy(() => import('@/pages/HookGeneratorPage').then((m) => ({ default: m.HookGeneratorPage })));
const ScriptGeneratorPage = lazy(() => import('@/pages/ScriptGeneratorPage').then((m) => ({ default: m.ScriptGeneratorPage })));
const ContentIdeasPage = lazy(() => import('@/pages/ContentIdeasPage').then((m) => ({ default: m.ContentIdeasPage })));
const EngagementAnalyzerPage = lazy(() => import('@/pages/EngagementAnalyzerPage').then((m) => ({ default: m.EngagementAnalyzerPage })));
const ContentCalendarPage = lazy(() => import('@/pages/ContentCalendarPage').then((m) => ({ default: m.ContentCalendarPage })));
const ProjectsPage = lazy(() => import('@/pages/ProjectsPage').then((m) => ({ default: m.ProjectsPage })));
const SavedDraftsPage = lazy(() => import('@/pages/SavedDraftsPage').then((m) => ({ default: m.SavedDraftsPage })));
const ReportsPage = lazy(() => import('@/pages/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const CollaborationPage = lazy(() => import('@/pages/CollaborationPage').then((m) => ({ default: m.CollaborationPage })));
const SettingsPage = lazy(() => import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const AdminDashboardPage = lazy(() => import('@/pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })));

function RouteFallback() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 space-y-4">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-4 w-80" />
      <div className="grid gap-4 sm:grid-cols-3 pt-4">
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-32 rounded-xl" />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <NotificationsProvider>
            <BrowserRouter>
              <Suspense fallback={<RouteFallback />}>
                <Routes>
                  {/* Public Routes */}
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />

                  {/* Protected Workspace Routes */}
                  <Route
                    element={
                      <ProtectedRoute>
                        <AppLayout />
                      </ProtectedRoute>
                    }
                  >
                    <Route path="/dashboard" element={<DashboardPage />} />
                    <Route path="/ai-studio" element={<AIStudioPage />} />
                    <Route path="/ai-chat" element={<AIChatPage />} />
                    <Route path="/captions" element={<CaptionGeneratorPage />} />
                    <Route path="/hooks" element={<HookGeneratorPage />} />
                    <Route path="/scripts" element={<ScriptGeneratorPage />} />
                    <Route path="/ideas" element={<ContentIdeasPage />} />
                    <Route path="/analyzer" element={<EngagementAnalyzerPage />} />
                    <Route path="/calendar" element={<ContentCalendarPage />} />
                    <Route path="/projects" element={<ProjectsPage />} />
                    <Route path="/drafts" element={<SavedDraftsPage />} />
                    <Route path="/reports" element={<ReportsPage />} />
                    <Route path="/collaboration" element={<CollaborationPage />} />
                    <Route path="/settings" element={<SettingsPage />} />
                    <Route
                      path="/admin"
                      element={
                        <ProtectedRoute adminOnly>
                          <AdminDashboardPage />
                        </ProtectedRoute>
                      }
                    />
                  </Route>

                  {/* Fallback */}
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
            <Toaster
              position="top-right"
              theme="dark"
              toastOptions={{
                style: {
                  background: '#151515',
                  border: '1px solid #292929',
                  color: '#FFFFFF',
                },
              }}
            />
          </NotificationsProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

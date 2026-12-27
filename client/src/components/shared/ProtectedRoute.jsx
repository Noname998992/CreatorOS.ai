import React from 'react';
import { Navigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Skeleton } from '@/components/ui/Badge';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export function ProtectedRoute({ children, adminOnly = false }) {
  const { user, loading, isAdmin, authReady } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-8">
        <div className="w-full max-w-md space-y-4">
          <Skeleton className="h-8 w-40 mx-auto" />
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-10 w-full" />
        </div>
      </div>
    );
  }

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="surface-panel max-w-lg p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-accent/15 text-accent">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-text-primary">Authentication Unavailable</h1>
          <p className="mt-2 text-sm text-text-secondary">
            Start the backend API in local mode or configure Firebase credentials in <code className="font-mono text-text-primary">client/.env</code>.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button asChild>
              <Link to="/">Back to Landing Page</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (adminOnly && !isAdmin) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6">
        <div className="surface-panel max-w-md p-8 text-center">
          <Lock className="mx-auto mb-3 h-9 w-9 text-accent" />
          <h2 className="text-lg font-bold text-text-primary">Administrator Access Required</h2>
          <p className="mt-2 text-sm text-text-secondary">
            This panel is restricted exclusively to the designated primary administrator account verified by the server.
          </p>
          <Button className="mt-5" asChild>
            <Link to="/dashboard">Return to Dashboard</Link>
          </Button>
        </div>
      </div>
    );
  }

  return children;
}

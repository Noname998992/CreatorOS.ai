import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Loader2, CheckCircle2 } from 'lucide-react';
import { Logo } from '@/components/shared/Logo';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/FormControls';
import { useAuth } from '@/contexts/AuthContext';
import { mapFirebaseAuthError } from '@/utils/formatters';

const schema = z.object({
  email: z.string().email('Enter a valid email address'),
});

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const { resetPassword, isFirebaseConfigured } = useAuth();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

  const onSubmit = async ({ email }) => {
    setError('');
    try {
      await resetPassword(email);
      setSent(true);
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="surface-panel w-full max-w-md p-8 space-y-6">
        <Logo size="sm" />
        {sent ? (
          <div className="space-y-4">
            <CheckCircle2 className="h-10 w-10 text-emerald-400" />
            <h1 className="text-xl font-bold text-text-primary">Check your inbox</h1>
            <p className="text-sm text-text-secondary">
              If an account exists for that email address, Firebase has sent a password reset link.
            </p>
            <Button asChild className="w-full">
              <Link to="/login">Return to Sign In</Link>
            </Button>
          </div>
        ) : (
          <>
            <div>
              <h1 className="text-2xl font-bold text-text-primary">Reset your password</h1>
              <p className="mt-1.5 text-sm text-text-secondary">
                Enter your account email and we&apos;ll send a secure Firebase reset link.
              </p>
            </div>
            {error && (
              <div className="rounded-lg border border-accent/40 bg-accent/10 px-3.5 py-2.5 text-sm text-red-300">
                {error}
              </div>
            )}
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="reset-email">Email</Label>
                <Input id="reset-email" type="email" placeholder="you@example.com" {...register('email')} />
                {errors.email && <p className="text-xs text-accent">{errors.email.message}</p>}
              </div>
              <Button type="submit" className="w-full" disabled={isSubmitting || !isFirebaseConfigured}>
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Send Reset Link'}
              </Button>
            </form>
            <Link to="/login" className="inline-flex items-center gap-1.5 text-sm text-text-secondary hover:text-text-primary">
              <ArrowLeft className="h-4 w-4" /> Back to Sign In
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

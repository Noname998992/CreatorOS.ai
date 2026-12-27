import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import heroBg from '@/assets/hero-bg.jpg';
import { Logo } from '@/components/shared/Logo';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/FormControls';
import { ConfigBanner } from '@/components/shared/StateViews';
import { useAuth } from '@/contexts/AuthContext';
import { mapFirebaseAuthError } from '@/utils/formatters';

const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
    email: z.string().email('Enter a valid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Za-z]/, 'Include at least one letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export function RegisterPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const { register: registerUser, authReady, authMode, backendStatus, isFirebaseConfigured } = useAuth();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(registerSchema) });

  const onSubmit = async (values) => {
    setAuthError('');
    try {
      await registerUser({
        name: values.name,
        email: values.email,
        password: values.password,
      });
      toast.success(
        authMode === 'firebase'
          ? 'Account created! Verification email sent.'
          : 'Account created! Welcome to CreatorOS.ai.'
      );
      navigate('/dashboard');
    } catch (error) {
      setAuthError(mapFirebaseAuthError(error));
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2 bg-background">
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16">
        <div className="mx-auto w-full max-w-md space-y-6">
          <Link to="/" className="inline-block">
            <Logo />
          </Link>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-text-primary">Create your CreatorOS account</h1>
            <p className="mt-1.5 text-sm text-text-secondary">
              Launch your private AI-powered influencer workspace in seconds.
            </p>
            <p className="mt-2 text-xs text-text-muted">
              Active mode: <span className="font-semibold text-accent uppercase">{authMode}</span>
            </p>
          </div>

          {authMode === 'firebase' && !isFirebaseConfigured && (
            <ConfigBanner
              missing={[
                'VITE_FIREBASE_API_KEY',
                'VITE_FIREBASE_AUTH_DOMAIN',
                'VITE_FIREBASE_PROJECT_ID',
                'VITE_FIREBASE_APP_ID',
              ]}
              compact
            />
          )}
          {authMode === 'firebase' &&
            backendStatus &&
            backendStatus.integrations?.firebaseAdmin !== true && (
              <ConfigBanner
                missing={[
                  backendStatus.status === 'unreachable'
                    ? 'a reachable Firebase Admin API (server/.env)'
                    : backendStatus.integrations?.firebaseAdminConfigured === false
                      ? 'FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY (server/.env)'
                      : 'a valid Firebase Admin service-account key (server/.env)',
                ]}
                compact
              />
            )}

          {authError && (
            <div className="rounded-lg border border-accent/40 bg-accent/10 px-3.5 py-2.5 text-sm text-red-300" role="alert">
              {authError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="reg-name">Full Name</Label>
              <Input id="reg-name" placeholder="Your creator name" {...register('name')} />
              {errors.name && <p className="text-xs text-accent">{errors.name.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reg-email">Email</Label>
              <Input id="reg-email" type="email" placeholder="you@example.com" autoComplete="email" {...register('email')} />
              {errors.email && <p className="text-xs text-accent">{errors.email.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reg-password">Password</Label>
              <div className="relative">
                <Input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Min. 8 chars with letters & numbers"
                  autoComplete="new-password"
                  className="pr-10"
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && <p className="text-xs text-accent">{errors.password.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reg-confirm">Confirm Password</Label>
              <Input
                id="reg-confirm"
                type={showPassword ? 'text' : 'password'}
                placeholder="Re-enter your password"
                autoComplete="new-password"
                {...register('confirmPassword')}
              />
              {errors.confirmPassword && <p className="text-xs text-accent">{errors.confirmPassword.message}</p>}
            </div>

            <Button type="submit" className="w-full" size="lg" disabled={isSubmitting || !authReady}>
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Create Account <ArrowRight className="h-4 w-4" /></>}
            </Button>
          </form>

          <p className="text-center text-sm text-text-secondary">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-accent hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>

      <div className="relative hidden lg:flex flex-col justify-end p-12 overflow-hidden border-l border-border bg-[#050505]">
        <img src={heroBg} alt="CreatorOS.ai visual" className="absolute inset-0 h-full w-full object-cover opacity-70" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050505] via-[#050505]/30 to-transparent" />
        <div className="relative z-10 max-w-md space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Private Workspace</p>
          <h2 className="font-display text-3xl font-bold text-white">
            Your ideas, drafts, and conversations stay yours.
          </h2>
          <p className="text-sm text-[#A1A1AA]">
            Every account receives an isolated Firestore workspace with email verification support.
          </p>
        </div>
      </div>
    </div>
  );
}

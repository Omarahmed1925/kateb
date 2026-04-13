'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { useEnhancedAuth } from '@/lib/auth/auth-context-enhanced';
import { ThemeToggle } from '@/components/theme-toggle';
import { Eye, EyeOff } from 'lucide-react';

export default function RegisterPage() {
  const router = useRouter();
  const { signUp, signInWithGoogle, error: authError } = useEnhancedAuth();
  const [formData, setFormData] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showUserExistsModal, setShowUserExistsModal] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setLoading(true);

    try {
      // Basic validation
      if (formData.password !== formData.confirmPassword) {
        setErrors({ confirmPassword: 'Passwords do not match' });
        setLoading(false);
        return;
      }

      // Password strength validation (must match secure-auth.ts requirements)
      if (formData.password.length < 8) {
        setErrors({ password: 'Password must be at least 8 characters' });
        setLoading(false);
        return;
      }

      if (!/[A-Z]/.test(formData.password)) {
        setErrors({ password: 'Password must contain an uppercase letter' });
        setLoading(false);
        return;
      }

      if (!/[a-z]/.test(formData.password)) {
        setErrors({ password: 'Password must contain a lowercase letter' });
        setLoading(false);
        return;
      }

      if (!/[0-9]/.test(formData.password)) {
        setErrors({ password: 'Password must contain a number' });
        setLoading(false);
        return;
      }

      if (!/[!@#$%^&*]/.test(formData.password)) {
        setErrors({ password: 'Password must contain a special character (!@#$%^&*)' });
        setLoading(false);
        return;
      }

      await signUp(formData.email, formData.password, formData.name);
      router.push('/create-workspace');
    } catch (err: any) {
      // Check if error is about user already existing
      const errorMessage = err.message || 'Registration failed';
      
      // Firebase "email-already-in-use" or our custom message
      if (errorMessage.toLowerCase().includes('already exists') || 
          errorMessage.toLowerCase().includes('already in use') ||
          errorMessage.toLowerCase().includes('sign in instead')) {
        setShowUserExistsModal(true);
      } else {
        setErrors({ form: errorMessage });
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignUp() {
    setLoading(true);
    try {
      await signInWithGoogle();
      router.push('/create-workspace');
    } catch (err: any) {
      const errorMessage = err.message || 'Failed to sign up with Google';
      
      if (errorMessage.toLowerCase().includes('already exists') || 
          errorMessage.toLowerCase().includes('already in use') ||
          errorMessage.toLowerCase().includes('sign in instead')) {
        setShowUserExistsModal(true);
      } else {
        setErrors({ form: errorMessage });
      }
      setLoading(false);
    }
  }

  function handleUserExistsOk() {
    setShowUserExistsModal(false);
    router.push('/login');
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background gradient-mesh px-4">
      <div className="fixed top-6 right-6 z-50">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-md p-8 card-modern rounded-3xl shadow-modern-lg animate-fade-in-up">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-black gradient-text mb-2">كاتب</h1>
          <p className="text-muted-foreground">Create your account</p>
        </div>

        {(errors.form || authError) && (
          <div className="mb-4 p-4 bg-destructive/10 border border-destructive/20 rounded-xl text-destructive text-sm font-medium">
            {errors.form || authError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 mb-6">
          <div>
            <label className="block text-sm font-medium mb-2">Full Name</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-4 py-3 border border-border rounded-xl bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all placeholder:text-muted-foreground"
              placeholder="John Doe"
              required
            />
            {errors.name && <p className="text-destructive text-xs mt-1">{errors.name}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Email</label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full px-4 py-3 border border-border rounded-xl bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all placeholder:text-muted-foreground"
              placeholder="you@example.com"
              required
            />
            {errors.email && <p className="text-destructive text-xs mt-1">{errors.email}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className="w-full px-4 py-3 border border-border rounded-xl bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all placeholder:text-muted-foreground"
                placeholder="••••••••"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Must be 8+ chars with uppercase, lowercase, number, and special character
            </p>
            {errors.password && <p className="text-destructive text-xs mt-1">{errors.password}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Confirm Password</label>
            <div className="relative">
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                value={formData.confirmPassword}
                onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                className="w-full px-4 py-3 border border-border rounded-xl bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all placeholder:text-muted-foreground"
                placeholder="••••••••"
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              >
                {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            {errors.confirmPassword && (
              <p className="text-destructive text-xs mt-1">{errors.confirmPassword}</p>
            )}
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="w-full btn-modern-primary rounded-xl py-3 text-base font-semibold"
          >
            {loading ? 'Creating account...' : 'Create account'}
          </Button>
        </form>

        <div className="my-6 flex items-center">
          <div className="flex-1 border-t border-border"></div>
          <span className="px-3 text-muted-foreground text-sm">Or</span>
          <div className="flex-1 border-t border-border"></div>
        </div>

        <Button
          onClick={handleGoogleSignUp}
          disabled={loading}
          variant="outline"
          className="w-full mb-6 rounded-xl py-3 border-border text-foreground hover:bg-muted"
        >
          Sign up with Google
        </Button>

        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{' '}
          <Link href="/login" className="text-primary hover:underline font-medium">
            Sign in
          </Link>
        </p>
      </div>

      {/* User Already Exists Modal */}
      {showUserExistsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-background border border-border rounded-2xl p-8 max-w-md mx-4 shadow-2xl animate-fade-in-up">
            <div className="text-center">
              <div className="w-16 h-16 bg-yellow-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg
                  className="w-8 h-8 text-yellow-500"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                  />
                </svg>
              </div>
              <h2 className="text-2xl font-bold mb-2">Account Already Exists</h2>
              <p className="text-muted-foreground mb-6">
                An account with this email already exists. Please sign in instead.
              </p>
              <Button
                onClick={handleUserExistsOk}
                className="w-full btn-modern-primary rounded-xl py-3"
              >
                Go to Sign In
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { confirmPasswordReset, verifyPasswordResetCode } from 'firebase/auth';
import { auth } from '@/lib/firebase/client';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/hooks/useTranslation';
import { Eye, EyeOff } from 'lucide-react';

function ResetPasswordContent() {
  const { t, locale } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [oobCode, setOobCode] = useState<string | null>(null);
  const [email, setEmail] = useState<string>('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  useEffect(() => {
    const code = searchParams.get('oobCode');
    if (!code) {
      setError(t('invalidLink'));
      setVerifying(false);
      return;
    }

    setOobCode(code);

    // Verify the code and get the email
    verifyPasswordResetCode(auth, code)
      .then((emailAddress) => {
        setEmail(emailAddress);
        setVerifying(false);
      })
      .catch((error) => {
        console.error('Error verifying reset code:', error);
        setError(t('invalidLink'));
        setVerifying(false);
      });
  }, [searchParams, t]);

  const validatePassword = (password: string): string | null => {
    if (password.length < 8) {
      return locale === 'ar' ? 'يجب أن تكون كلمة المرور 8 أحرف على الأقل.' : 'Password must be at least 8 characters.';
    }
    if (!/[A-Z]/.test(password)) {
      return locale === 'ar' ? 'يجب أن تحتوي كلمة المرور على حرف كبير واحد على الأقل.' : 'Password must contain at least one uppercase letter.';
    }
    if (!/[a-z]/.test(password)) {
      return locale === 'ar' ? 'يجب أن تحتوي كلمة المرور على حرف صغير واحد على الأقل.' : 'Password must contain at least one lowercase letter.';
    }
    if (!/[0-9]/.test(password)) {
      return locale === 'ar' ? 'يجب أن تحتوي كلمة المرور على رقم واحد على الأقل.' : 'Password must contain at least one number.';
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');

    // Validate passwords match
    if (newPassword !== confirmPassword) {
      setError(locale === 'ar' ? 'كلمات المرور غير متطابقة.' : 'Passwords do not match.');
      return;
    }

    // Validate password strength
    const passwordError = validatePassword(newPassword);
    if (passwordError) {
      setError(passwordError);
      return;
    }

    if (!oobCode) {
      setError(locale === 'ar' ? 'رمز إعادة التعيين مفقود.' : 'Reset code is missing.');
      return;
    }

    setLoading(true);

    try {
      // Reset the password in Firebase
      await confirmPasswordReset(auth, oobCode, newPassword);

      setSuccess(true);

      // Redirect to login after 3 seconds
      setTimeout(() => {
        router.push('/login');
      }, 3000);
    } catch (error: any) {
      console.error('Password reset error:', error);

      switch (error.code) {
        case 'auth/expired-action-code':
          setError(locale === 'ar' ? 'انتهت صلاحية رابط إعادة التعيين. يرجى طلب رابط جديد.' : 'Reset link has expired. Please request a new one.');
          break;
        case 'auth/invalid-action-code':
          setError(locale === 'ar' ? 'رابط إعادة التعيين غير صالح. يرجى طلب رابط جديد.' : 'Invalid reset link. Please request a new one.');
          break;
        case 'auth/weak-password':
          setError(locale === 'ar' ? 'كلمة المرور ضعيفة جداً.' : 'Password is too weak.');
          break;
        default:
          setError(locale === 'ar' ? 'فشل إعادة تعيين كلمة المرور. يرجى المحاولة مرة أخرى.' : 'Failed to reset password. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  if (verifying) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary/30 border-t-primary rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">{t('loading')}...</p>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <Link href="/" className="text-4xl font-black gradient-text">
              كاتب
            </Link>
          </div>

          <div className="card-modern rounded-2xl p-8 text-center">
            <div className="w-16 h-16 bg-green-100 dark:bg-green-900 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg
                className="w-8 h-8 text-green-600 dark:text-green-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
            </div>

            <h2 className="text-2xl font-bold mb-2">
              {t('passwordResetSuccess')}
            </h2>
            <p className="text-muted-foreground mb-6">
              {t('passwordResetSuccessDesc')}
            </p>

            <Link href="/login">
              <Button className="w-full btn-modern-primary">
                {t('backToLogin')}
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (error && !oobCode) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <Link href="/" className="text-4xl font-black gradient-text">
              كاتب
            </Link>
          </div>

          <div className="card-modern rounded-2xl p-8 text-center">
            <div className="w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg
                className="w-8 h-8 text-destructive"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </div>

            <h2 className="text-2xl font-bold mb-2">
              {t('invalidLink')}
            </h2>
            <p className="text-muted-foreground mb-6">{error}</p>

            <div className="space-y-3">
              <Link href="/forgot-password">
                <Button className="w-full btn-modern-primary">
                  {t('requestNewLink')}
                </Button>
              </Link>
              <Link href="/login">
                <Button variant="outline" className="w-full">
                  {t('backToLogin')}
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background gradient-mesh flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link href="/" className="text-4xl font-black gradient-text">
            كاتب
          </Link>
          <h1 className="text-2xl font-bold mt-4">
            {t('createNewPassword')}
          </h1>
          <p className="text-muted-foreground mt-2">
            {t('resettingPasswordFor').replace('{email}', email)}
          </p>
        </div>

        <div className="card-modern rounded-2xl p-8">
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4">
                <p className="text-sm text-destructive">{error}</p>
              </div>
            )}

            <div>
              <label htmlFor="newPassword" className="block text-sm font-medium mb-2">
                {t('newPassword')}
              </label>
              <div className="relative">
                <input
                  id="newPassword"
                  type={showNewPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={t('enterNewPassword')}
                  className="w-full px-4 py-3 pr-12 border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                  disabled={loading}
                  minLength={8}
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showNewPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                {t('passwordRequirements')}
              </p>
            </div>

            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium mb-2">
                {t('confirmPassword')}
              </label>
              <div className="relative">
                <input
                  id="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t('reenterPassword')}
                  className="w-full px-4 py-3 pr-12 border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                  disabled={loading}
                  minLength={8}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={loading || !newPassword || !confirmPassword}
              className="w-full btn-modern-primary"
            >
              {loading ? (
                <div className="flex items-center justify-center gap-2">
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  {t('resetting')}...
                </div>
              ) : (
                t('resetPassword')
              )}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <Link
              href="/login"
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              ← {t('backToLogin')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary/30 border-t-primary rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    }>
      <ResetPasswordContent />
    </Suspense>
  );
}

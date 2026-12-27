import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Alert, Button, Card } from '../design-system';

export function AuthScreen() {
  const { signInWithGoogle, oauthError } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setError(null);
    setSubmitting(true);
    const res = await signInWithGoogle();
    if (res.error) {
      setError(res.error);
      setSubmitting(false);
    }
  };

  const displayError = error || oauthError;

  return (
    <div className="min-h-dvh bg-canvas-outer flex justify-center">
      <div className="w-full max-w-md bg-surface min-h-dvh shadow-sm flex flex-col">
        {/* Header */}
        <div className="bg-primary text-primary-foreground px-6 pt-10 pb-8 rounded-b-3xl shadow-md">
          <div className="flex items-center gap-3.5 mb-4">
            <img
              src="/brand-emblem.png"
              alt="AshtarLions Logo"
              className="w-14 h-14 rounded-2xl object-cover shrink-0 shadow-md ring-1 ring-white/15"
            />
            <div>
              <h1 className="text-xl font-extrabold tracking-tight">AshtarLions</h1>
              <p className="text-xs text-slate-300 font-medium">
                Annual Event Contributions &amp; Expenses
              </p>
            </div>
          </div>

          <p className="text-sm text-slate-300 leading-relaxed">
            Sign in with your Google account to record your annual event contributions and track
            your expenses.
          </p>
        </div>

        {/* Sign-In Body */}
        <div className="px-6 pt-8 pb-8 flex-1 flex flex-col">
          <Card padding="lg" className="space-y-4">
            <div>
              <h2 className="text-base font-extrabold text-ink">Sign in to continue</h2>
              <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                New members are registered automatically on first sign-in.
              </p>
            </div>

            {displayError && <Alert variant="error">{displayError}</Alert>}

            <Button
              variant="outline"
              size="lg"
              fullWidth
              disabled={submitting}
              onClick={() => void handleGoogleSignIn()}
              icon={<GoogleIcon />}
              className="border-border-strong font-bold text-ink"
            >
              {submitting ? 'Redirecting to Google...' : 'Continue with Google'}
            </Button>
          </Card>

          <div className="mt-auto pt-6">
            <Alert variant="info" icon={<ShieldCheck className="w-4 h-4 text-positive" />}>
              <strong>Privacy Built-in:</strong> Secondary members can only view and update their own
              entries. Only the <strong>Super Admin</strong> can view all members&apos; contributions
              across the event.
            </Alert>
          </div>
        </div>
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

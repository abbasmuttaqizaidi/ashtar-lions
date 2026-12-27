import { useState, type FormEvent } from 'react';
import { Crown, Eye, EyeOff, Lock, LogIn, ShieldCheck, User, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Alert, Button, IconButton, InputField, SegmentedTabs } from '../design-system';
import { normalizeUsername } from '../lib/supabase';

export function AuthScreen() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const switchMode = (nextMode: 'signin' | 'signup') => {
    setMode(nextMode);
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const res =
      mode === 'signin'
        ? await signIn(username, password)
        : await signUp(name, username, password);

    if (res.error) {
      setError(res.error);
    }
    setSubmitting(false);
  };

  return (
    <div className="min-h-dvh bg-canvas-outer flex justify-center">
      <div className="w-full max-w-md bg-surface min-h-dvh shadow-sm flex flex-col">
        {/* Header */}
        <div className="bg-primary text-primary-foreground px-6 pt-10 pb-8 rounded-b-3xl shadow-md">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-2xl bg-surface text-primary flex items-center justify-center shadow-sm">
              <Crown className="w-6 h-6 stroke-[2.4]" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight">AshtarLions</h1>
              <p className="text-xs text-slate-300 font-medium">
                Annual Event Contributions &amp; Expenses
              </p>
            </div>
          </div>

          <p className="text-sm text-slate-300 leading-relaxed">
            {mode === 'signin'
              ? 'Sign in with your unique username and password to manage your event contributions and expenses.'
              : 'Create your member account to record your annual event contributions and track your expenses.'}
          </p>
        </div>

        {/* Form Body */}
        <div className="px-6 pt-6 pb-8 flex-1 flex flex-col">
          <SegmentedTabs
            value={mode}
            onChange={switchMode}
            className="mb-6"
            options={[
              { value: 'signin', label: 'Sign In', icon: <LogIn className="w-4 h-4" /> },
              { value: 'signup', label: 'Sign Up', icon: <UserPlus className="w-4 h-4" /> },
            ]}
          />

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <InputField
                id="name"
                label="Full Name"
                type="text"
                required
                autoComplete="name"
                placeholder="e.g. Ali Abbas"
                value={name}
                onChange={(e) => setName(e.target.value)}
                leftAdornment={<User className="w-4 h-4" />}
              />
            )}

            <InputField
              id="username"
              label="Username"
              type="text"
              required
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="username"
              placeholder="e.g. ali_lions"
              value={username}
              onChange={(e) => setUsername(e.target.value.replace(/\s+/g, ''))}
              leftAdornment={<span className="font-bold text-sm">@</span>}
              hint={
                mode === 'signup' && username.trim().length > 0
                  ? `Unique ID: @${normalizeUsername(username)}`
                  : undefined
              }
            />

            <InputField
              id="password"
              label="Password"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={6}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              placeholder={mode === 'signup' ? 'Minimum 6 characters' : 'Enter your password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              leftAdornment={<Lock className="w-4 h-4" />}
              rightAdornment={
                <IconButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </IconButton>
              }
            />

            {error && <Alert variant="error">{error}</Alert>}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              disabled={submitting}
              className="mt-2"
            >
              {submitting
                ? mode === 'signin'
                  ? 'Signing in...'
                  : 'Creating account...'
                : mode === 'signin'
                ? 'Sign In'
                : 'Create Account'}
            </Button>
          </form>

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

import { CheckCircle2, Database, ShieldAlert, Terminal } from 'lucide-react';
import { Alert, Card } from '../design-system';

export function SupabaseSetupScreen() {
  return (
    <div className="min-h-dvh bg-canvas-outer flex justify-center">
      <div className="w-full max-w-md bg-surface min-h-dvh shadow-sm flex flex-col p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center shadow-sm">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-ink">AshtarLions</h1>
            <p className="text-xs font-medium text-ink-muted">Supabase Backend Setup Required</p>
          </div>
        </div>

        <Alert variant="neutral" className="mb-5">
          <p className="font-semibold text-ink mb-1">Connect your Supabase project to continue</p>
          <p className="text-ink-muted">
            Environment variables <code className="font-mono bg-surface px-1 rounded">VITE_SUPABASE_URL</code> and{' '}
            <code className="font-mono bg-surface px-1 rounded">VITE_SUPABASE_ANON_KEY</code> are not configured yet.
          </p>
        </Alert>

        <ol className="space-y-4 text-sm text-ink flex-1">
          <li className="flex gap-3">
            <span className="w-6 h-6 rounded-md bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
              1
            </span>
            <div>
              <p className="font-semibold text-ink flex items-center gap-1.5">
                <Database className="w-4 h-4 text-ink" /> Run Database Schema
              </p>
              <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                Open your Supabase Dashboard → <strong>SQL Editor</strong> and execute{' '}
                <code className="font-mono bg-secondary px-1 py-0.5 rounded">supabase/schema.sql</code>.
              </p>
            </div>
          </li>

          <li className="flex gap-3">
            <span className="w-6 h-6 rounded-md bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
              2
            </span>
            <div>
              <p className="font-semibold text-ink flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-positive" /> Disable Email Confirmation
              </p>
              <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                In Supabase → <strong>Authentication → Providers → Email</strong>, toggle OFF{' '}
                <strong>Confirm email</strong> so username + password sign-ups work immediately.
              </p>
            </div>
          </li>

          <li className="flex gap-3">
            <span className="w-6 h-6 rounded-md bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
              3
            </span>
            <div>
              <p className="font-semibold text-ink flex items-center gap-1.5">
                <Terminal className="w-4 h-4 text-ink" /> Add Environment Variables
              </p>
              <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                Add your Project URL and Anon Key to <code className="font-mono bg-secondary px-1 rounded">.env</code>{' '}
                locally or in Vercel Project Settings → Environment Variables, then redeploy.
              </p>
            </div>
          </li>
        </ol>

        <Card variant="subtle" padding="sm" className="mt-6 text-center text-xs text-ink-muted">
          See <code className="font-mono">README.md</code> for step-by-step instructions.
        </Card>
      </div>
    </div>
  );
}

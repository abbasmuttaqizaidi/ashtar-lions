import { ShieldAlert, Database, CheckCircle2, Terminal } from 'lucide-react';

export function SupabaseSetupScreen() {
  return (
    <div className="min-h-dvh bg-slate-100 flex justify-center">
      <div className="w-full max-w-md bg-white min-h-dvh shadow-sm flex flex-col p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-2xl bg-slate-900 text-amber-400 flex items-center justify-center shadow-sm">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-slate-900">Ashtar Lions</h1>
            <p className="text-xs font-medium text-slate-500">Supabase Backend Setup Required</p>
          </div>
        </div>

        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 mb-5">
          <p className="text-sm font-semibold text-amber-900 mb-1">
            Connect your Supabase project to continue
          </p>
          <p className="text-xs text-amber-800 leading-relaxed">
            Environment variables <code className="font-mono bg-amber-100 px-1 rounded">VITE_SUPABASE_URL</code> and{' '}
            <code className="font-mono bg-amber-100 px-1 rounded">VITE_SUPABASE_ANON_KEY</code> are not configured yet.
          </p>
        </div>

        <ol className="space-y-4 text-sm text-slate-700 flex-1">
          <li className="flex gap-3">
            <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
              1
            </span>
            <div>
              <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                <Database className="w-4 h-4 text-amber-600" /> Run Database Schema
              </p>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Open your Supabase Dashboard → <strong>SQL Editor</strong> and execute{' '}
                <code className="font-mono bg-slate-100 px-1 py-0.5 rounded">supabase/schema.sql</code>.
              </p>
            </div>
          </li>

          <li className="flex gap-3">
            <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
              2
            </span>
            <div>
              <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Disable Email Confirmation
              </p>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                In Supabase → <strong>Authentication → Providers → Email</strong>, toggle OFF{' '}
                <strong>Confirm email</strong> so username + password sign-ups work immediately.
              </p>
            </div>
          </li>

          <li className="flex gap-3">
            <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
              3
            </span>
            <div>
              <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                <Terminal className="w-4 h-4 text-slate-700" /> Add Environment Variables
              </p>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Add your Project URL and Anon Key to <code className="font-mono bg-slate-100 px-1 rounded">.env</code>{' '}
                locally or in Vercel Project Settings → Environment Variables, then redeploy.
              </p>
            </div>
          </li>
        </ol>

        <div className="mt-6 pt-4 border-t border-slate-100 text-center text-xs text-slate-400">
          See <code className="font-mono">README.md</code> for step-by-step instructions.
        </div>
      </div>
    </div>
  );
}

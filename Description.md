# Ashtar Lions — Architecture & Database Separation (`Description.md`)

This document explains how **Ashtar Lions** uses a shared Supabase project while keeping its database tables, functions, and user profiles strictly separated from any existing side project.

---

## 1. Two-Schema Database Separation

The Supabase Postgres database is divided into two completely isolated schemas:

| Schema | Purpose | Tables | Accessed By |
| :--- | :--- | :--- | :--- |
| **`public`** | Existing side project | `categories`, `games`, `runner_ups`, `star_player` | Existing side project only |
| **`ashtar_lions`** | Ashtar Lions app | `profiles`, `annual_events`, `contributions`, `expenses` | `ashtar-lions` React app only |

- **Zero overlap:** Ashtar Lions does **not** create, read, update, or delete any table in `public`.
- All Ashtar Lions SQL definitions, indexes, triggers, functions, and Row Level Security (RLS) policies live inside [`supabase/schema.sql`](./supabase/schema.sql) under the `ashtar_lions` schema.

---

## 2. How the React App Targets `ashtar_lions`

In [`src/lib/supabase.ts`](./src/lib/supabase.ts), the Supabase client explicitly pins the Postgres schema:

```ts
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  db: {
    schema: 'ashtar_lions',
  },
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
```

Because `db.schema` is set to `'ashtar_lions'`, every `supabase.from(...)` and `supabase.rpc(...)` call in [`src/lib/api.ts`](./src/lib/api.ts) and [`src/context/AuthContext.tsx`](./src/context/AuthContext.tsx) automatically queries `ashtar_lions.*` instead of `public.*`.

### PostgREST API Exposure
For Supabase REST/RPC requests to reach the `ashtar_lions` schema:
- `ashtar_lions` is exposed alongside `public` (`pgrst.db_schemas = 'public, graphql_public, ashtar_lions'`).
- In Supabase Dashboard, this corresponds to **Project Settings → Data API → Exposed schemas** containing `ashtar_lions`.

---

## 3. Shared `auth.users` Isolation (Google OAuth)

Supabase Authentication (`auth.users`) is shared across the project, so **AshtarLions** isolates its user onboarding explicitly:

1. **Google OAuth Sign-In:** [`src/components/AuthScreen.tsx`](./src/components/AuthScreen.tsx) uses `supabase.auth.signInWithOAuth({ provider: 'google' })`.
2. **On-Demand Profile Provisioning (`ashtar_lions.ensure_oauth_profile()`):** When a user signs into AshtarLions, [`src/context/AuthContext.tsx`](./src/context/AuthContext.tsx) checks `ashtar_lions.profiles`. Only if no profile exists for `auth.uid()` does it call `ashtar_lions.ensure_oauth_profile()`, which derives a unique username from the user's Google email and inserts into `ashtar_lions.profiles`.
3. **Zero cross-app leakage:** Users who sign into the side project in `public` never trigger profile creation inside `ashtar_lions.profiles` unless they explicitly open and sign into AshtarLions.

---

## 4. Roles & Row Level Security (RLS)

All four tables in `ashtar_lions` have RLS enabled:

- **First Super Admin assignment:** When the very first user signs up for Ashtar Lions (when no `super_admin` exists in `ashtar_lions.profiles`), `handle_new_user()` assigns `role = 'super_admin'`. All subsequent sign-ups default to `role = 'member'` (secondary user).
- **Role protection:** A `BEFORE UPDATE` trigger (`guard_profile_role_update`) prevents secondary users from promoting themselves. Only a `super_admin` can change roles via `ashtar_lions.set_member_role(target_user_id, new_role)`.
- **Privacy enforcement (`contributions` & `expenses`):**
  - **Secondary Users (`member`):** Can read, insert, update, and delete **only their own** entries (`user_id = auth.uid()`), and writes are allowed only while the selected event in `ashtar_lions.annual_events` has `status = 'active'`. They cannot query other members' contributions or expenses.
  - **Super Admin (`super_admin`):** Verified via `ashtar_lions.is_super_admin()`; can view all members' profiles, contributions, and expenses, create/close/reopen/delete `annual_events`, and manage member roles.

---

## 5. Environment Variables & Vercel Security

- **Frontend / Vercel (`VITE_*`):** Only store the public URL and publishable/anon key:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY` (or `VITE_SUPABASE_KEY`, both are supported in [`src/lib/supabase.ts`](./src/lib/supabase.ts))
- **Never expose in frontend or Vercel `VITE_*`:** Keep the Postgres database password and `service_role` / secret key strictly private and never include them in client-side code or `.env` variables prefixed with `VITE_`.

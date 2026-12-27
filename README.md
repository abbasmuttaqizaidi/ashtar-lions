# Ashtar Lions — Annual Event Financial Tracker

A mobile-first React + TypeScript + Supabase web application built for **Ashtar Lions** to track annual event contributions (*contro*) and member expenses (*kharch*), ready to deploy on **Vercel**.

## Key Features

- **Simple Username + Password Auth**
  - Sign Up with **Name**, **Unique Username**, and **Password**
  - Sign In with **Username** and **Password**
- **Role-Based Privacy (Enforced by Supabase RLS)**
  - **Super Admin**:
    - Sees **all members' contributions** (*kisne kitna contro diya*), expenses, and remaining balances for every annual event.
    - Views event-wide financial totals (Total Contro Pool, Total Spent, Net Remaining Balance).
    - Drills into any member's detailed contribution & expense ledger.
    - Creates, activates, or closes Annual Events (`Annual Event 2026`, etc.).
    - Can also record contributions/expenses on behalf of any member and promote/demote roles.
  - **Secondary Users (Members)**:
    - Strictly see **only their own hisab** (private at the database level via Row Level Security).
    - Record their event contribution (e.g., ₹2,000 contro) and track every expense made from that contribution (e.g., Food, Decor, Sound, Travel, Printing, General), with live remaining balance calculation.

## 1. Supabase Setup

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in your Supabase dashboard, paste the entire contents of [`supabase/schema.sql`](./supabase/schema.sql), and click **Run**. *(Everything is isolated inside its own `ashtar_lions` Postgres schema so it never mixes with tables in `public`.)*
3. In **Project Settings → Data API → Exposed schemas**, ensure `ashtar_lions` is included alongside `public`.
4. Go to **Authentication → Providers → Email** and **turn OFF "Confirm email"** (since users sign up with a username rather than a real inbox). Click **Save**.
4. Copy your **Project URL** and **Anon Key** from **Project Settings → API**.
5. Create a `.env` file (copy `.env.example`):
   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```

> **First Super Admin**: The very first account that signs up is automatically assigned `super_admin`. Every subsequent account is created as a secondary user (`member`). You can also promote any user later via the Super Admin **Members** tab or SQL:
> ```sql
> update public.profiles set role = 'super_admin' where username = 'your_username';
> ```

## 2. Run Locally

```bash
npm install
npm run dev
```

## 3. Deploy to Vercel

1. Push this folder (`ashtar-lions`) to GitHub / GitLab / Bitbucket (or run `npx vercel`).
2. In Vercel Project Settings → **Environment Variables**, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Deploy! [`vercel.json`](./vercel.json) is preconfigured for Vite + SPA routing.

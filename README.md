# AshtarLions — Annual Event Financial Tracker

A mobile-first React + TypeScript + Supabase web application built for **AshtarLions** to track annual event contributions and member expenses, ready to deploy on **Vercel**.

## Key Features

- **Google Sign-In / Sign-Up (Supabase OAuth)**
  - Single-tap **Continue with Google** authentication.
  - On first sign-in to AshtarLions, a profile is automatically provisioned in `ashtar_lions.profiles`.
- **Role-Based Privacy (Enforced by Supabase RLS)**
  - **Super Admin**:
    - Sees **all members' contributions**, expenses, and remaining balances for every annual event.
    - Views event-wide financial totals (Total Contributed, Total Spent, Net Event Balance).
    - Drills into any member's detailed contribution & expense entries.
    - Creates, closes, reopens, or deletes Annual Events (`Annual Event 2026`, etc.) and manages member roles.
  - **Secondary Users (Members)**:
    - Strictly see **only their own entries** (enforced at the database level via Row Level Security).
    - Record their event contributions (e.g. ₹2,000) and track every expense made from that contribution, with live remaining balance calculation.

## 1. Supabase Setup

1. Create or open your project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in your Supabase dashboard, paste the entire contents of [`supabase/schema.sql`](./supabase/schema.sql), and click **Run**. *(Everything is isolated inside the `ashtar_lions` schema so it never mixes with tables in `public`.)*
3. In **Project Settings → Data API → Exposed schemas**, ensure `ashtar_lions` is included alongside `public`.
4. Enable **Google OAuth**:
   - In [Google Cloud Console](https://console.cloud.google.com/apis/credentials), create an **OAuth 2.0 Client ID** (Web application) with Authorized redirect URI:
     `https://<your-project-ref>.supabase.co/auth/v1/callback`
   - In Supabase Dashboard → **Authentication → Providers → Google**, toggle **Enable**, paste the **Client ID** and **Client Secret**, and **Save**.
   - In Supabase Dashboard → **Authentication → URL Configuration**, add your local dev URL (`http://localhost:5174`) and your Vercel production URL under **Redirect URLs** (and set **Site URL**).
5. Copy `.env.example` to `.env`:
   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```

> **First Super Admin**: The very first user who signs into AshtarLions is automatically assigned `super_admin`. Every subsequent account is created as a secondary user (`member`).

## 2. Run Locally

```bash
npm install
npm run dev
```

## 3. Deploy to Vercel

1. Push to GitHub and import into Vercel.
2. In Vercel Project Settings → **Environment Variables**, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Deploy! [`vercel.json`](./vercel.json) is preconfigured for Vite + SPA routing.

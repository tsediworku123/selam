# Tela

A Next.js 16 + React 19 + Tailwind CSS v4 + Supabase application.

## Prerequisites

- Node.js 20.9+
- npm 10+
- A Supabase project (for database and authentication)

## Getting Started

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Copy `.env.example` to `.env.local` (already created for local development) and fill in your Supabase project credentials from **Supabase Dashboard -> Project Settings -> API**:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   ```

3. **Run the development server**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000) in your browser.

## Available Scripts

- `npm run dev` — Start the Next.js development server (Turbopack)
- `npm run build` — Build the production bundle
- `npm run start` — Start the production server
- `npm run lint` — Run ESLint
- `npm run typegen` — Generate Next.js route and layout TypeScript types
- `npm run typecheck` — Generate Next.js types and run `tsc --noEmit`

## Project Structure

- `app/` — App Router pages, layouts, and global styles
- `lib/env.ts` — Environment variable validation and helpers
- `lib/supabase/client.ts` — Browser Supabase client
- `lib/supabase/server.ts` — Server Component / Route Handler Supabase client
- `lib/supabase/proxy.ts` — Supabase SSR session refresh helper
- `proxy.ts` — Next.js 16 request proxy for keeping Supabase auth sessions fresh
- `public/` — Static assets

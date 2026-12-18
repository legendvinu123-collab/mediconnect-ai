# MediConnect AI — Phase 1 Monorepo

MediConnect AI is a three-portal healthcare platform built as a pnpm monorepo with Next.js (App Router, TypeScript, Tailwind CSS) and Supabase (Auth, PostgreSQL, Row Level Security, and Private Storage).

## Portals Overview

| Portal | App Directory | Local URL | Theme | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| **Patient Portal** | `apps/patient` | `http://localhost:3100` | Healthcare Blue (`#2563EB` / `#0284C7`) | Patient onboarding, sign-in, doctor discovery preview, appointment booking preview, AI assistant & emergency info placeholders |
| **Doctor Portal** | `apps/doctor` | `http://localhost:3101` | Emerald Green (`#059669` / `#10B981`) | Doctor registration, medical credential & document upload, verification status tracking, and clinical appointment dashboard |
| **Admin Portal** | `apps/admin` | `http://localhost:3102` | Dark Purple (`#4C1D95` / `#7C3AED`) | Restricted admin sign-in, doctor application review/approval workflow, system monitoring, and audit logs |

## Monorepo Structure

```text
mediconnect-ai/
├── apps/
│   ├── patient/                # Website 1 — Patient Portal (port 3100)
│   ├── doctor/                 # Website 2 — Doctor Portal (port 3101)
│   └── admin/                  # Website 3 — Admin Portal (port 3102)
├── packages/
│   ├── shared-types/           # @mediconnect/shared-types — TypeScript domain models & enums
│   ├── shared-utils/           # @mediconnect/shared-utils — Env validation, formatters, validators
│   ├── shared-ui/              # @mediconnect/shared-ui — Portal-themed React UI components & Lucide icons
│   └── supabase/               # @mediconnect/supabase — SSR/browser clients, auth, storage, typed queries & SQL migrations
├── docs/
│   ├── architecture.md         # Three-portal architecture, shared packages & security boundaries
│   ├── database.md             # 8-table PostgreSQL schema & RLS security model
│   ├── environment.md          # Public vs server-only environment variable guide
│   └── phase1-status.md        # Completed Phase 1 features, pending Phase 2+ items & verification report
├── .env.example                # Environment variable template (placeholders only)
├── .gitignore
├── package.json                # Root workspace scripts
├── pnpm-workspace.yaml         # Workspace globs (apps/*, packages/*)
└── tsconfig.base.json          # Shared strict TypeScript configuration
```

## Prerequisites

- **Node.js**: `>= 20.0.0`
- **pnpm**: `10.x` (declared via `"packageManager": "pnpm@10.0.0"`)
  - On Windows PowerShell where execution policies may block `npm.ps1`, use `pnpm.cmd` or `cmd /c pnpm ...`.
- **Supabase Project** (optional for UI preview; required for live Auth, PostgreSQL, and Storage):
  - Free or Pro project at [supabase.com](https://supabase.com).

## Installation

Install all workspace dependencies from the repository root:

```bash
pnpm install
```

Build the shared workspace packages (`@mediconnect/shared-types`, `@mediconnect/shared-utils`, `@mediconnect/supabase`, `@mediconnect/shared-ui`):

```bash
pnpm build
```

## Environment Setup

1. Copy `.env.example` to `.env.local` at the repository root (or inside each app directory if deploying independently):

   ```bash
   cp .env.example .env.local
   ```

2. Populate your Supabase project credentials in `.env.local`:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key-placeholder
   SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key-server-only

   NEXT_PUBLIC_PATIENT_URL=http://localhost:3100
   NEXT_PUBLIC_DOCTOR_URL=http://localhost:3101
   NEXT_PUBLIC_ADMIN_URL=http://localhost:3102
   ```

> **Graceful Unconfigured Mode:** If `NEXT_PUBLIC_SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_ANON_KEY` are missing or left as placeholders, all three portals render cleanly with clear configuration notices and labeled **Demonstration Data** instead of crashing or faking authentication. See [docs/environment.md](docs/environment.md) for full details.

## Running All 3 Portals

Start all three portals in parallel from the root:

```bash
pnpm dev
```

Or start each portal individually:

```bash
# Patient Portal -> http://localhost:3100
pnpm dev:patient

# Doctor Portal -> http://localhost:3101
pnpm dev:doctor

# Admin Portal -> http://localhost:3102
pnpm dev:admin
```

### Useful Workspace Commands

```bash
pnpm typecheck   # Run TypeScript typechecking across all packages and apps
pnpm build       # Build all packages and Next.js production bundles
pnpm lint        # Lint/check all workspace packages and apps
```

## Supabase Setup & Migrations

1. Create a new Supabase project.
2. Open the **SQL Editor** in your Supabase Dashboard (or use the Supabase CLI).
3. Run the migrations in order:
   1. [`packages/supabase/migrations/0001_initial_schema.sql`](packages/supabase/migrations/0001_initial_schema.sql) — Creates enums, all 8 core tables (`profiles`, `patients`, `doctors`, `doctor_applications`, `doctor_documents`, `appointments`, `notifications`, `audit_logs`), foreign keys, indexes, `updated_at` triggers, and the `on_auth_user_created` profile provisioning trigger.
   2. [`packages/supabase/migrations/0002_rls_policies.sql`](packages/supabase/migrations/0002_rls_policies.sql) — Enables Row Level Security on all 8 tables, creates helper functions (`current_user_role()`, `is_admin()`), configures strict role-based isolation policies, and provisions the private `doctor-documents` storage bucket with folder-scoped RLS.
4. Provision your first administrator account by promoting an existing user's `role` to `'admin'` in `public.profiles` via the Supabase SQL Editor (the signup trigger intentionally blocks self-assigning `'admin'`):

   ```sql
   update public.profiles
   set role = 'admin'
   where email = 'admin@yourdomain.com';
   ```

See [docs/database.md](docs/database.md) for the complete schema and RLS documentation.

## Phase 1 Completed Features

- **Monorepo & Shared Packages**: pnpm workspace with strict TypeScript, `@mediconnect/shared-types`, `@mediconnect/shared-utils`, `@mediconnect/shared-ui`, and `@mediconnect/supabase`.
- **Database & Security**: 8-table PostgreSQL schema, automatic profile trigger, strict RLS policies preventing cross-patient access and doctor self-approval, and a private `doctor-documents` storage bucket.
- **Patient Portal (`localhost:3100`)**: Landing page (`/`), real Supabase Auth login (`/login`) & registration (`/register`), session-aware dashboard (`/dashboard`) with stat cards, appointments preview, doctor discovery preview, and clearly labeled Phase 1 AI Assistant & Emergency Info placeholders.
- **Doctor Portal (`localhost:3101`)**: Clinical landing/login (`/` and `/login`), doctor registration & private document upload (`/register`), verification status tracker (`/verification-pending`), and doctor dashboard (`/dashboard`) with appointment management.
- **Admin Portal (`localhost:3102`)**: Restricted admin login (`/` and `/login`), admin analytics & system monitoring dashboard (`/dashboard`), and doctor application management (`/applications`) with approve/reject/review workflows.

## Pending Phase 2+ Features

- Live AI Healthcare Assistant (LLM triage, symptom intake, RAG clinical knowledge base)
- Real-time video consultations & WebRTC/telehealth integration
- Live emergency dispatch / SOS geolocation routing
- Automated payment processing & insurance verification
- Real-time push/email/SMS notification delivery workers
- Multi-clinic scheduling & calendar sync

## Documentation

- [Architecture Guide](docs/architecture.md)
- [Database Schema & RLS Model](docs/database.md)
- [Environment Variables](docs/environment.md)
- [Phase 1 Status & Verification Report](docs/phase1-status.md)

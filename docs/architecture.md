# MediConnect AI — Architecture Guide

## Overview

MediConnect AI is structured as a **three-portal pnpm monorepo** where each user persona operates an independent Next.js (App Router) application backed by shared TypeScript packages and a unified Supabase backend.

```text
+-------------------------------------------------------------------+
|                        Client Applications                        |
|                                                                   |
|  +---------------------+ +-------------------+ +---------------+  |
|  |   Patient Portal    | |   Doctor Portal   | | Admin Portal  |  |
|  |   apps/patient      | |   apps/doctor     | | apps/admin    |  |
|  |   localhost:3100    | |   localhost:3101  | | localhost:3102|  |
|  +----------+----------+ +---------+---------+ +-------+-------+  |
+-------------|----------------------|-------------------|----------+
              |                      |                   |
+-------------v----------------------v-------------------v----------+
|                         Shared Packages                           |
|                                                                   |
|  @mediconnect/shared-ui     (Portal-themed UI & Lucide icons)     |
|  @mediconnect/supabase      (Browser/SSR clients, Auth, Storage)  |
|  @mediconnect/shared-utils  (Env checks, formatters, validators)  |
|  @mediconnect/shared-types  (Domain models, enums, API wrappers)  |
+------------------------------------+------------------------------+
                                     |
+------------------------------------v------------------------------+
|                        Supabase Platform                          |
|  PostgreSQL + RLS (8 tables) | Auth | Private Storage Bucket      |
+-------------------------------------------------------------------+
```

## Three-Portal Monorepo Architecture

1. **Patient Portal (`apps/patient` — Port `3100`)**
   - Public-facing landing page (`/`), patient authentication (`/login`, `/register`), and session-aware dashboard (`/dashboard`).
   - Focuses on accessibility, appointment visibility, doctor discovery, and Phase 1 previews for AI Healthcare Assistant and Emergency Assistance.

2. **Doctor Portal (`apps/doctor` — Port `3101`)**
   - Dedicated clinical portal with landing/login (`/` and `/login`), credentialed onboarding (`/register`), verification status tracking (`/verification-pending`), and clinical dashboard (`/dashboard`).
   - Integrates with `doctor_applications` and the private `doctor-documents` storage bucket.

3. **Admin Portal (`apps/admin` — Port `3102`)**
   - Restricted administrative interface (`/` and `/login`), platform overview & system monitoring (`/dashboard`), and doctor credential review (`/applications`).
   - Enforces admin role checks before allowing application approval, rejection, or status transitions.

Separating the portals into three independent Next.js apps allows:
- Independent deployment, scaling, and domain routing (e.g., `app.`, `doctor.`, `admin.`).
- Strict bundle isolation so admin-only workflows and UI are never shipped to patient browsers.
- Distinct visual identities tailored to each user's context.

## Shared Packages

| Package | Path | Responsibility |
| :--- | :--- | :--- |
| `@mediconnect/shared-types` | `packages/shared-types` | Canonical TypeScript interfaces and const/enum definitions (`UserRole`, `DoctorVerificationStatus`, `AppointmentStatus`, `NotificationType`, `DoctorDocumentType`, `Profile`, `Patient`, `Doctor`, `DoctorApplication`, `DoctorDocument`, `Appointment`, `Notification`, `AuditLog`, `DemoDataItem`). |
| `@mediconnect/shared-utils` | `packages/shared-utils` | Pure utilities: `isSupabaseConfigured()`, `getPublicSupabaseConfig()`, date/time formatters, status badge metadata mappers, input validators (`isValidEmail`, `isValidPassword`, `isValidPhone`, `isValidLicenseNumber`), and `getErrorMessage()`. |
| `@mediconnect/shared-ui` | `packages/shared-ui` | Cohesive React component library (`BrandLogo`, `Button`, `Card`, `Input`, `Select`, `Textarea`, `Badge`, `StatusBadge`, `StatCard`, `DemoBanner`, `Alert`, `PortalNavbar`, `PortalSidebar`, `AuthCard`, `EmptyState`) using Tailwind CSS and `lucide-react`. |
| `@mediconnect/supabase` | `packages/supabase` | `@supabase/ssr` & `@supabase/supabase-js` wrappers (`createBrowserSupabaseClient`, `createServerSupabaseClient`, `updateSupabaseSession`), auth helpers (`signIn`, `signUp`, `signOut`, `getCurrentProfile`), private storage helpers, typed table queries/mutations, and SQL migrations. |

## Design System Differentiation

All three portals share the same structural primitives from `@mediconnect/shared-ui` while applying distinct portal theme tokens (`PortalTheme = 'patient' | 'doctor' | 'admin'`):

- **Patient Portal (`patient`)**: Healthcare Blue (`#2563EB` / `#0284C7` accents) on crisp white and light-blue (`#F0F7FF` / `#EFF6FF`) backgrounds for a calm, approachable experience.
- **Doctor Portal (`doctor`)**: Emerald Green (`#059669` / `#10B981` accents) on clean white clinical surfaces for clarity and clinical authority.
- **Admin Portal (`admin`)**: Dark Purple (`#4C1D95` / `#7C3AED` accents) with deep slate/indigo-purple dark sidebar navigation and administrative analytics cards.

## Security Boundaries

1. **No Fake Authentication**: When Supabase environment variables are absent or placeholders, portals display a configuration notice and clearly labeled **Demonstration Data** (`DemoBanner` / `isDemo` flags) rather than simulating authenticated sessions.
2. **Public vs. Server-Only Keys**: Frontend bundles only ever read `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. `SUPABASE_SERVICE_ROLE_KEY` is strictly server-only and never referenced in `apps/*` client code or `packages/shared-ui`.
3. **Database-Enforced Authorization (RLS)**: UI route checks are backed by PostgreSQL Row Level Security in `0002_rls_policies.sql`. Even if a user calls Supabase APIs directly with the anon key:
   - Signup triggers (`handle_new_user`) ignore any client-supplied `'admin'` role.
   - Patients can only read/write their own records and appointments.
   - Doctors cannot self-approve (`verification_status` and `verified_by` are protected).
   - Only verified admins (`public.is_admin()`) can approve/reject doctor applications or read `audit_logs`.
4. **Private Credential Storage**: Doctor licenses and board certifications are stored in the private `doctor-documents` bucket (`public = false`) scoped by `auth.uid()` folder paths and accessed via signed URLs.

# MediConnect AI — Database Schema & RLS Security Model

All database migrations live in `packages/supabase/migrations/` and target Supabase PostgreSQL (`pgcrypto` enabled).

- `0001_initial_schema.sql`: Enums, 8 core tables, foreign keys, indexes, `updated_at` triggers, and automatic profile provisioning.
- `0002_rls_policies.sql`: Row Level Security (RLS) policies on all 8 tables, security helper functions, and the private `doctor-documents` storage bucket.

---

## Enums

| Enum | Values |
| :--- | :--- |
| `public.user_role` | `'patient'`, `'doctor'`, `'admin'` |
| `public.doctor_verification_status` | `'pending'`, `'under_review'`, `'approved'`, `'rejected'` |
| `public.appointment_status` | `'scheduled'`, `'confirmed'`, `'completed'`, `'cancelled'` |
| `public.notification_type` | `'appointment'`, `'verification'`, `'system'`, `'message'` |
| `public.doctor_document_type` | `'medical_license'`, `'board_certification'`, `'government_id'`, `'other'` |

---

## Core Tables (8 Tables)

### 1. `public.profiles`
1:1 extension of `auth.users` storing role and contact metadata.
- **Columns**: `id` (PK, FK -> `auth.users.id` cascade), `email` (unique, not null), `full_name` (not null), `role` (`user_role`, default `'patient'`), `phone`, `avatar_url`, `created_at`, `updated_at`.
- **Triggers**:
  - `trg_profiles_updated_at`: Updates `updated_at` on row modification.
  - `on_auth_user_created` (`handle_new_user()`): Automatically creates a profile when a user signs up. Only allows `'doctor'` or `'patient'` from signup metadata—never `'admin'`.

### 2. `public.patients`
Patient-specific demographic and medical profile fields.
- **Columns**: `id` (UUID PK), `profile_id` (unique FK -> `profiles.id` cascade), `date_of_birth`, `gender`, `blood_group`, `emergency_contact_name`, `emergency_contact_phone`, `medical_notes`, `created_at`, `updated_at`.

### 3. `public.doctors`
Doctor clinical profile and verification state.
- **Columns**: `id` (UUID PK), `profile_id` (unique FK -> `profiles.id` cascade), `specialty`, `license_number`, `years_experience` (`>= 0`), `clinic_name`, `bio`, `consultation_fee` (`>= 0`), `verification_status` (`doctor_verification_status`, default `'pending'`), `is_accepting_patients` (default `false`), `verified_at`, `verified_by` (FK -> `profiles.id`), `created_at`, `updated_at`.

### 4. `public.doctor_applications`
Submitted onboarding applications reviewed by administrators.
- **Columns**: `id` (UUID PK), `doctor_id` (FK -> `doctors.id` cascade), `profile_id` (FK -> `profiles.id` cascade), `specialty`, `license_number`, `years_experience` (`>= 0`), `clinic_name`, `status` (`doctor_verification_status`, default `'pending'`), `reviewer_notes`, `reviewed_by` (FK -> `profiles.id`), `reviewed_at`, `submitted_at`, `created_at`, `updated_at`.

### 5. `public.doctor_documents`
Metadata references for private credential files uploaded to Supabase Storage.
- **Columns**: `id` (UUID PK), `application_id` (FK -> `doctor_applications.id` cascade), `doctor_id` (FK -> `doctors.id` cascade), `profile_id` (FK -> `profiles.id` cascade), `document_type` (`doctor_document_type`), `file_name`, `storage_path` (unique), `mime_type`, `file_size_bytes` (`>= 0`), `verified` (boolean, default `false`), `created_at`, `updated_at`.

### 6. `public.appointments`
Patient-to-doctor appointment records.
- **Columns**: `id` (UUID PK), `patient_id` (FK -> `patients.id` cascade), `doctor_id` (FK -> `doctors.id` cascade), `scheduled_at` (timestamptz), `duration_minutes` (default `30`, `1..480`), `status` (`appointment_status`, default `'scheduled'`), `reason`, `notes`, `meeting_url`, `created_at`, `updated_at`.

### 7. `public.notifications`
In-app user notifications.
- **Columns**: `id` (UUID PK), `user_id` (FK -> `profiles.id` cascade), `type` (`notification_type`, default `'system'`), `title`, `message`, `is_read` (default `false`), `metadata` (jsonb), `created_at`, `updated_at`.

### 8. `public.audit_logs`
Immutable audit trail of security and administrative actions.
- **Columns**: `id` (UUID PK), `actor_id` (FK -> `profiles.id` set null), `actor_role` (`user_role`), `action`, `entity_type`, `entity_id`, `details` (jsonb), `ip_address` (inet), `created_at`.

---

## Row Level Security (RLS) Model

RLS is **enabled on all 8 tables**. Two `SECURITY DEFINER` helper functions (`public.current_user_role()` and `public.is_admin()`) evaluate the authenticated user's role safely without triggering recursive RLS lookups.

| Table | Patient Access | Doctor Access | Admin Access |
| :--- | :--- | :--- | :--- |
| `profiles` | View/insert/update own profile (cannot escalate role to `admin`); view approved doctors' basic profiles | View/insert/update own profile; view profiles of patients with whom they have appointments | View & update all profiles |
| `patients` | Strictly isolated: view/insert/update own record only (`profile_id = auth.uid()`) | View only patients who have an appointment with them | View all patients |
| `doctors` | View `approved` doctors only | View/insert own `pending` record; update own bio/fields without modifying `verification_status`, `verified_at`, or `verified_by` | View all doctors; update verification status & approval fields |
| `doctor_applications` | None | View & submit own `pending` application (`reviewed_by`/`reviewed_at` must be null); **cannot** self-approve or update status | View all applications; review, approve, or reject |
| `doctor_documents` | None | View, upload (`verified = false`), and delete (`verified = false`) own documents | View all & mark documents verified |
| `appointments` | View/update own appointments; create appointments only with `approved` doctors | View & update appointments assigned to them | Full access |
| `notifications` | View & mark own notifications as read | View & mark own notifications as read | Full access |
| `audit_logs` | Insert own action logs only; **cannot** read | Insert own action logs only; **cannot** read | View all audit logs & insert |

### Private Storage Bucket (`doctor-documents`)
- Provisioned as **private** (`public = false`) in `0002_rls_policies.sql`.
- Storage object policies restrict `INSERT`, `SELECT`, and `DELETE` to authenticated users whose first folder segment matches `auth.uid()::text`.
- Admins (`public.is_admin()`) have `SELECT` access across all folders in `doctor-documents` to review credentials via signed URLs.

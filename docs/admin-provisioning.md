# Secure Super Admin Provisioning

As of migration `0009_security_hardening.sql`, **no administrator email is hardcoded in SQL migrations**.

## How to Provision the Super Admin Account

1. Ensure the administrator account has signed up (or signed in via Google OAuth) at least once so a row exists in `auth.users` and `public.profiles`.
2. In **Supabase Dashboard → SQL Editor** (running as privileged `postgres` role), execute:

```sql
update public.profiles
set role = 'super_admin', updated_at = now()
where lower(email) = lower('<YOUR_AUTHORIZED_ADMIN_EMAIL>');
```

3. Set the matching server-only environment variable on your hosting provider (e.g., Vercel `mediconnect-admin` project and local `apps/admin/.env.local`):

```bash
AUTHORIZED_ADMIN_EMAIL=<YOUR_AUTHORIZED_ADMIN_EMAIL>
```

> Never prefix `AUTHORIZED_ADMIN_EMAIL` with `NEXT_PUBLIC_`, and never commit real credentials to git.

## Security Guarantees
- Client signup metadata (`role: 'admin'` or `role: 'super_admin'`) is ignored by `handle_new_user()`.
- `prevent_profile_role_change()` blocks non-privileged users from changing `profiles.role` via the API or SQL.
- `public.is_admin()` checks `profiles.role = 'super_admin'`.
- `apps/admin` middleware and API routes enforce **both** `AUTHORIZED_ADMIN_EMAIL` and `profiles.role === 'super_admin'`, and fail closed in production.

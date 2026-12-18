-- =============================================================================
-- MediConnect AI — 0003_super_admin_enum.sql
-- Add 'super_admin' to public.user_role enum (must run in its own transaction)
-- =============================================================================

alter type public.user_role add value if not exists 'super_admin';

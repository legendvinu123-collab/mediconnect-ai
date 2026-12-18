-- =============================================================================
-- MediConnect AI — 0006_phase3_doctor_verification_enums.sql
-- Extend doctor_verification_status and doctor_document_type enums
-- (must run in its own transaction before referencing new enum values)
-- =============================================================================

alter type public.doctor_verification_status add value if not exists 'draft';
alter type public.doctor_verification_status add value if not exists 'additional_info_required';
alter type public.doctor_verification_status add value if not exists 'suspended';

alter type public.doctor_document_type add value if not exists 'medical_degree';
alter type public.doctor_document_type add value if not exists 'academic_document';

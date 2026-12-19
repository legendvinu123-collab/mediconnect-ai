/**
 * MediConnect AI — Safe Synthetic Staging Seed Script
 *
 * SAFETY GUARANTEES:
 * 1. Refuses to run unless ALLOW_STAGING_SEED === 'true'.
 * 2. Hard-blocks the production Supabase project ref (`wdxfnbiepfpogdyuuibt`).
 * 3. Uses purely synthetic `.invalid` emails and zero real personal/medical data.
 * 4. Requires STAGING_SUPABASE_URL, STAGING_SUPABASE_SERVICE_ROLE_KEY, and STAGING_TEST_PASSWORD.
 *
 * Usage:
 *   ALLOW_STAGING_SEED=true \
 *   STAGING_SUPABASE_URL=https://<staging-ref>.supabase.co \
 *   STAGING_SUPABASE_SERVICE_ROLE_KEY=<staging-service-role-key> \
 *   STAGING_TEST_PASSWORD=<random-12+-char-password> \
 *   node scripts/seed-staging.mjs
 */

const PRODUCTION_REF = 'wdxfnbiepfpogdyuuibt';

const url = (process.env.STAGING_SUPABASE_URL || '').replace(/\/$/, '');
const serviceKey = process.env.STAGING_SUPABASE_SERVICE_ROLE_KEY || '';
const password = process.env.STAGING_TEST_PASSWORD || '';
const allowSeed = process.env.ALLOW_STAGING_SEED === 'true';

if (!allowSeed) {
  console.error('ABORT: Set ALLOW_STAGING_SEED=true to confirm staging target.');
  process.exit(1);
}
if (!url || !serviceKey || password.length < 12) {
  console.error(
    'ABORT: STAGING_SUPABASE_URL, STAGING_SUPABASE_SERVICE_ROLE_KEY, and STAGING_TEST_PASSWORD (min 12 chars) are required.',
  );
  process.exit(1);
}
if (url.includes(PRODUCTION_REF)) {
  console.error('ABORT: Refusing to seed the production Supabase project!');
  process.exit(1);
}

const headers = {
  apikey: serviceKey,
  Authorization: `Bearer ${serviceKey}`,
  'Content-Type': 'application/json',
  Prefer: 'resolution=merge-duplicates,return=representation',
};

async function api(path, options = {}) {
  const res = await fetch(`${url}${path}`, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) },
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  if (!res.ok) {
    throw new Error(`${options.method || 'GET'} ${path} -> ${res.status}: ${JSON.stringify(json)}`);
  }
  return json;
}

async function ensureUser({ email, fullName, role }) {
  const list = await api('/auth/v1/admin/users?page=1&per_page=200');
  const existing = (list.users || []).find((u) => u.email?.toLowerCase() === email.toLowerCase());
  let user = existing;

  if (!user) {
    user = await api('/auth/v1/admin/users', {
      method: 'POST',
      body: JSON.stringify({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName, role: role === 'doctor' ? 'doctor' : 'patient' },
      }),
    });
    console.log(`Created auth user: ${email}`);
  } else {
    console.log(`Auth user exists: ${email}`);
  }

  // Ensure profile row with intended synthetic role (privileged service_role)
  await api('/rest/v1/profiles?on_conflict=id', {
    method: 'POST',
    body: JSON.stringify({
      id: user.id,
      email,
      full_name: fullName,
      role,
    }),
  });

  return user;
}

async function main() {
  console.log(`Seeding isolated STAGING Supabase project: ${url}`);

  // 1. Synthetic Super Admin
  const admin = await ensureUser({
    email: 'admin.staging@mediconnect.invalid',
    fullName: 'Synthetic Staging Super Admin',
    role: 'super_admin',
  });

  // 2. Synthetic Patient (no real personal or medical data)
  const patientUser = await ensureUser({
    email: 'patient.staging@mediconnect.invalid',
    fullName: 'Synthetic Test Patient',
    role: 'patient',
  });
  await api('/rest/v1/patients?on_conflict=profile_id', {
    method: 'POST',
    body: JSON.stringify({
      profile_id: patientUser.id,
      date_of_birth: '1990-01-01',
      gender: 'unspecified',
      blood_group: null,
      medical_notes: 'Synthetic staging record only — no real medical data.',
    }),
  });

  // 3. Synthetic Approved Doctor (visible & bookable in staging discovery)
  const docApproved = await ensureUser({
    email: 'doctor.approved.staging@mediconnect.invalid',
    fullName: 'Dr. Synthetic Approved',
    role: 'doctor',
  });
  const [approvedDocRow] = await api('/rest/v1/doctors?on_conflict=profile_id', {
    method: 'POST',
    body: JSON.stringify({
      profile_id: docApproved.id,
      specialty: 'Internal Medicine',
      license_number: 'STG-APR-0001',
      years_experience: 10,
      medical_degree: 'MBBS, MD (Synthetic)',
      university: 'Staging Demo Medical College',
      graduation_year: 2016,
      council_name: 'Synthetic Test Medical Council',
      clinic_name: 'Staging Demo Clinic A',
      clinic_address: '100 Test Boulevard, Demo District',
      city: 'Bengaluru',
      locality: 'Indiranagar',
      latitude: 12.9716,
      longitude: 77.5946,
      consultation_fee: 500,
      bio: 'Synthetic approved test physician profile for staging QA only.',
      availability_summary: 'Mon–Fri, 10:00–16:00 (Staging)',
      verification_status: 'approved',
      is_accepting_patients: true,
      verified_by: admin.id,
      verified_at: new Date().toISOString(),
    }),
  });
  await api('/rest/v1/doctor_applications?on_conflict=doctor_id', {
    method: 'POST',
    body: JSON.stringify({
      doctor_id: approvedDocRow.id,
      profile_id: docApproved.id,
      specialty: 'Internal Medicine',
      license_number: 'STG-APR-0001',
      years_experience: 10,
      clinic_name: 'Staging Demo Clinic A',
      status: 'approved',
      official_registry_verified: true,
      registry_reference: 'STG-REF-0001',
      reviewed_by: admin.id,
      reviewed_at: new Date().toISOString(),
    }),
  }).catch(() => {});

  // 4. Synthetic Pending Doctor (must remain hidden & unbookable)
  const docPending = await ensureUser({
    email: 'doctor.pending.staging@mediconnect.invalid',
    fullName: 'Dr. Synthetic Pending',
    role: 'doctor',
  });
  const [pendingDocRow] = await api('/rest/v1/doctors?on_conflict=profile_id', {
    method: 'POST',
    body: JSON.stringify({
      profile_id: docPending.id,
      specialty: 'Cardiology',
      license_number: 'STG-PND-0002',
      years_experience: 6,
      clinic_name: 'Staging Demo Clinic B',
      city: 'Mumbai',
      locality: 'Bandra',
      consultation_fee: 700,
      verification_status: 'pending',
      is_accepting_patients: false,
    }),
  });
  await api('/rest/v1/doctor_applications', {
    method: 'POST',
    body: JSON.stringify({
      doctor_id: pendingDocRow.id,
      profile_id: docPending.id,
      specialty: 'Cardiology',
      license_number: 'STG-PND-0002',
      years_experience: 6,
      clinic_name: 'Staging Demo Clinic B',
      status: 'pending',
      official_registry_verified: false,
    }),
  }).catch(() => {});

  // 5. Synthetic Rejected Doctor (must remain hidden & unbookable)
  const docRejected = await ensureUser({
    email: 'doctor.rejected.staging@mediconnect.invalid',
    fullName: 'Dr. Synthetic Rejected',
    role: 'doctor',
  });
  await api('/rest/v1/doctors?on_conflict=profile_id', {
    method: 'POST',
    body: JSON.stringify({
      profile_id: docRejected.id,
      specialty: 'Dermatology',
      license_number: 'STG-REJ-0003',
      years_experience: 4,
      clinic_name: 'Staging Demo Clinic C',
      city: 'Delhi',
      locality: 'Saket',
      consultation_fee: 400,
      verification_status: 'rejected',
      is_accepting_patients: false,
    }),
  });

  console.log('\nStaging seed complete! Synthetic accounts ready:');
  console.log('  - Super Admin:     admin.staging@mediconnect.invalid');
  console.log('  - Patient:         patient.staging@mediconnect.invalid');
  console.log('  - Approved Doctor: doctor.approved.staging@mediconnect.invalid');
  console.log('  - Pending Doctor:  doctor.pending.staging@mediconnect.invalid');
  console.log('  - Rejected Doctor: doctor.rejected.staging@mediconnect.invalid');
}

main().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});

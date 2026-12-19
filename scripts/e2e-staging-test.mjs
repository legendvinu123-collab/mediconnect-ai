/**
 * MediConnect AI — Authenticated Staging E2E & RLS Security Test Suite
 *
 * SAFETY GUARANTEES:
 * 1. Refuses to run unless ALLOW_STAGING_E2E === 'true'.
 * 2. Hard-blocks the production Supabase project ref (`wdxfnbiepfpogdyuuibt`).
 * 3. Uses only the synthetic staging accounts created by scripts/seed-staging.mjs.
 */

import assert from 'node:assert/strict';

const PRODUCTION_REF = 'wdxfnbiepfpogdyuuibt';
const url = (process.env.STAGING_SUPABASE_URL || '').replace(/\/$/, '');
const anonKey = process.env.STAGING_SUPABASE_ANON_KEY || '';
const password = process.env.STAGING_TEST_PASSWORD || '';

if (process.env.ALLOW_STAGING_E2E !== 'true') {
  console.error('ABORT: Set ALLOW_STAGING_E2E=true to confirm staging target.');
  process.exit(1);
}
if (!url || !anonKey || !password) {
  console.error('ABORT: STAGING_SUPABASE_URL, STAGING_SUPABASE_ANON_KEY, and STAGING_TEST_PASSWORD are required.');
  process.exit(1);
}
if (url.includes(PRODUCTION_REF)) {
  console.error('ABORT: Refusing to run E2E mutations against production!');
  process.exit(1);
}

async function signIn(email) {
  const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: anonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  assert.ok(res.ok && data.access_token, `Login failed for ${email}: ${JSON.stringify(data)}`);
  return { token: data.access_token, userId: data.user.id };
}

async function rest(token, path, options = {}) {
  const res = await fetch(`${url}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: res.status, ok: res.ok, data: json };
}

let passed = 0;
async function check(name, fn) {
  try {
    await fn();
    console.log(`PASS: ${name}`);
    passed += 1;
  } catch (err) {
    console.error(`FAIL: ${name}\n  -> ${err.message}`);
    process.exitCode = 1;
  }
}

async function main() {
  const patient = await signIn('patient.staging@mediconnect.invalid');
  const approvedDoc = await signIn('doctor.approved.staging@mediconnect.invalid');
  const pendingDoc = await signIn('doctor.pending.staging@mediconnect.invalid');
  const admin = await signIn('admin.staging@mediconnect.invalid');

  const ptRows = (await rest(patient.token, `patients?profile_id=eq.${patient.userId}&select=id`)).data;
  const approvedDocRows = (await rest(approvedDoc.token, `doctors?profile_id=eq.${approvedDoc.userId}&select=id`)).data;
  const pendingDocRows = (await rest(pendingDoc.token, `doctors?profile_id=eq.${pendingDoc.userId}&select=id`)).data;

  const patientId = ptRows[0].id;
  const approvedDoctorId = approvedDocRows[0].id;
  const pendingDoctorId = pendingDocRows[0].id;
  let appointmentId = null;

  await check('Patient sees only approved doctor in public_verified_doctors', async () => {
    const r = await rest(patient.token, 'public_verified_doctors?select=id,verification_status');
    assert.equal(r.status, 200);
    assert.ok(r.data.some((d) => d.id === approvedDoctorId));
    assert.ok(!r.data.some((d) => d.id === pendingDoctorId));
  });

  await check('Private columns (license_number, email) blocked on public_verified_doctors', async () => {
    const r1 = await rest(patient.token, 'public_verified_doctors?select=license_number');
    const r2 = await rest(patient.token, 'public_verified_doctors?select=email');
    assert.equal(r1.status, 400);
    assert.equal(r2.status, 400);
  });

  await check('Patient can book appointment with approved accepting doctor', async () => {
    const r = await rest(patient.token, 'appointments', {
      method: 'POST',
      body: JSON.stringify({
        patient_id: patientId,
        doctor_id: approvedDoctorId,
        scheduled_at: new Date(Date.now() + 86400000).toISOString(),
        reason: 'Synthetic staging checkup',
        status: 'scheduled',
      }),
    });
    assert.equal(r.status, 201, JSON.stringify(r.data));
    appointmentId = r.data[0].id;
  });

  await check('Patient CANNOT book appointment with pending doctor', async () => {
    const r = await rest(patient.token, 'appointments', {
      method: 'POST',
      body: JSON.stringify({
        patient_id: patientId,
        doctor_id: pendingDoctorId,
        scheduled_at: new Date(Date.now() + 86400000).toISOString(),
        reason: 'Should be blocked',
        status: 'scheduled',
      }),
    });
    assert.equal(r.ok, false);
  });

  await check('Patient CANNOT modify protected appointment notes or confirm status', async () => {
    const r1 = await rest(patient.token, `appointments?id=eq.${appointmentId}`, {
      method: 'PATCH',
      body: JSON.stringify({ notes: 'Tampered clinical note' }),
    });
    const r2 = await rest(patient.token, `appointments?id=eq.${appointmentId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'confirmed' }),
    });
    assert.equal(r1.ok, false);
    assert.equal(r2.ok, false);
  });

  await check('Unrelated (pending) doctor CANNOT read patient record', async () => {
    const r = await rest(pendingDoc.token, `patients?id=eq.${patientId}&select=id,medical_notes`);
    assert.equal(r.status, 200);
    assert.equal(r.data.length, 0);
  });

  await check('Approved doctor CAN update assigned appointment status and notes', async () => {
    const r = await rest(approvedDoc.token, `appointments?id=eq.${appointmentId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'confirmed', notes: 'Confirmed in staging test.' }),
    });
    assert.equal(r.ok, true, JSON.stringify(r.data));
  });

  await check('Patient CANNOT escalate own role to super_admin', async () => {
    const r = await rest(patient.token, `profiles?id=eq.${patient.userId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role: 'super_admin' }),
    });
    assert.equal(r.ok, false);
  });

  await check('Non-admin CANNOT insert into audit_logs', async () => {
    const r = await rest(patient.token, 'audit_logs', {
      method: 'POST',
      body: JSON.stringify({ actor_id: patient.userId, action: 'spoof', entity_type: 'test' }),
    });
    assert.equal(r.ok, false);
  });

  await check('Super Admin CAN read audit_logs and cannot delete them (immutable)', async () => {
    const ins = await rest(admin.token, 'audit_logs', {
      method: 'POST',
      body: JSON.stringify({ actor_id: admin.userId, action: 'staging.e2e', entity_type: 'system' }),
    });
    assert.equal(ins.status, 201, JSON.stringify(ins.data));
    const del = await rest(admin.token, `audit_logs?id=eq.${ins.data[0].id}`, {
      method: 'DELETE',
    });
    assert.equal(del.ok, false);
  });

  console.log(`\nStaging E2E tests passed: ${passed}`);
}

main().catch((err) => {
  console.error('E2E suite error:', err.message);
  process.exit(1);
});

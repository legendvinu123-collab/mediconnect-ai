import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`PASS: ${name}`);
    passed += 1;
  } catch (err) {
    console.error(`FAIL: ${name}\n  -> ${err.message}`);
    process.exitCode = 1;
  }
}

console.log('=== MediConnect AI Security & RLS Static Verification ===');

const m0009 = read('packages/supabase/migrations/0009_security_hardening.sql');

test('0009 removes hardcoded Super Admin email', () => {
  assert.doesNotMatch(m0009, /@gmail\.com/i);
  assert.match(m0009, /select null::text;/);
  assert.match(m0009, /p\.role::text = 'super_admin'/);
});

test('0009 restricts doctor access to approved doctors & active appointments', () => {
  assert.match(m0009, /d\.verification_status = 'approved'/);
  assert.match(m0009, /a\.status::text in \('scheduled', 'confirmed', 'completed'\)/);
});

test('0009 enforces appointment booking only with approved accepting doctors', () => {
  assert.match(m0009, /and status = 'scheduled'/);
  assert.match(m0009, /and d\.is_accepting_patients = true/);
});

test('0009 blocks patient modification of protected appointment fields', () => {
  assert.match(m0009, /enforce_appointment_update_rules/);
  assert.match(m0009, /Patients cannot modify clinical appointment notes/);
  assert.match(m0009, /Patients may only cancel their own appointments/);
});

test('0009 public_verified_doctors view excludes PII & private credentials', () => {
  const viewMatch = m0009.match(/create or replace view public\.public_verified_doctors[\s\S]*?from public\.doctors d/);
  assert.ok(viewMatch, 'public_verified_doctors view missing');
  const viewSql = viewMatch[0];
  for (const forbidden of ['p.email', 'p.phone', 'date_of_birth', 'license_number', 'council_registration_details', 'verified_by']) {
    assert.ok(!viewSql.includes(forbidden), `View exposes forbidden column: ${forbidden}`);
  }
  assert.match(m0009, /drop policy if exists "Public can view approved doctors"/);
  assert.match(m0009, /drop policy if exists "Users can view approved doctor profiles"/);
});

test('0009 forces re-verification on approved doctor credential changes', () => {
  assert.match(m0009, /credential_changed boolean/);
  assert.match(m0009, /new\.verification_status := 'pending'/);
  assert.match(m0009, /new\.is_accepting_patients := false/);
});

test('0009 hardens doctor-documents bucket size, mime types, and ownership', () => {
  assert.match(m0009, /file_size_limit = 10485760/);
  assert.match(m0009, /allowed_mime_types = array\['application\/pdf', 'image\/png', 'image\/jpeg', 'image\/webp'\]/);
  assert.match(m0009, /storage_path like auth\.uid\(\)::text \|\| '\/%'/);
  assert.match(m0009, /dd\.verified = true/);
});

test('0009 secures audit_logs as admin-insert-only and immutable', () => {
  assert.match(m0009, /drop policy if exists "Authenticated users can insert own audit logs"/);
  assert.match(m0009, /create policy "Only admins can insert audit logs"/);
  assert.match(m0009, /prevent_audit_log_mutation/);
});

test('queries.ts uses public_verified_doctors view without private fields', () => {
  const q = read('packages/supabase/src/queries.ts');
  assert.match(q, /\.from\('public_verified_doctors'\)/);
  const selectMatch = q.match(/const PUBLIC_VERIFIED_DOCTOR_SELECT =[\s\S]*?;/);
  assert.ok(selectMatch, 'PUBLIC_VERIFIED_DOCTOR_SELECT missing');
  assert.doesNotMatch(selectMatch[0], /(license_number|council_registration_details|official_registry_verified)/);
});

for (const app of ['patient', 'doctor', 'admin']) {
  test(`apps/${app} middleware fails closed when unconfigured or profile missing`, () => {
    const mw = read(`apps/${app}/src/middleware.ts`);
    assert.match(mw, /auth_unavailable/);
    assert.match(mw, /profileError\s*\|\|\s*!profile/);
  });

  test(`apps/${app} next.config.ts sets security headers`, () => {
    const cfg = read(`apps/${app}/next.config.ts`);
    assert.match(cfg, /X-Frame-Options/);
    assert.match(cfg, /X-Content-Type-Options/);
    assert.match(cfg, /Referrer-Policy/);
    assert.match(cfg, /Strict-Transport-Security/);
  });
}

for (const app of ['patient', 'doctor']) {
  test(`apps/${app} /api/geocode enforces rate limit and max query length`, () => {
    const gc = read(`apps/${app}/src/app/api/geocode/route.ts`);
    assert.match(gc, /RATE_LIMIT_MAX_REQUESTS/);
    assert.match(gc, /status:\s*429/);
    assert.match(gc, /MAX_QUERY_LENGTH/);
  });
}

console.log(`\nTotal passed: ${passed}`);

import { NextResponse } from 'next/server';
import {
  DOCTOR_VERIFICATION_STATUSES,
  type DoctorVerificationStatus,
} from '@mediconnect/shared-types';
import {
  createAuditLog,
  reviewDoctorApplication,
} from '@mediconnect/supabase';
import { verifyAdminServerSession } from '@/lib/admin-auth';

interface ReviewRequestBody {
  applicationId?: string;
  doctorId?: string;
  status?: DoctorVerificationStatus;
  reviewerNotes?: string | null;
}

export async function POST(request: Request) {
  const session = await verifyAdminServerSession();

  if (
    session.status === 'unconfigured' ||
    session.status === 'unauthenticated'
  ) {
    return NextResponse.json({ error: session.reason }, { status: 401 });
  }

  if (session.status === 'forbidden') {
    return NextResponse.json({ error: session.reason }, { status: 403 });
  }

  let body: ReviewRequestBody;
  try {
    body = (await request.json()) as ReviewRequestBody;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400 },
    );
  }

  if (
    !body.applicationId ||
    !body.doctorId ||
    !body.status ||
    !DOCTOR_VERIFICATION_STATUSES.includes(body.status)
  ) {
    return NextResponse.json(
      {
        error:
          'applicationId, doctorId, and a valid verification status are required.',
      },
      { status: 400 },
    );
  }

  const reviewResult = await reviewDoctorApplication(session.client, {
    applicationId: body.applicationId,
    doctorId: body.doctorId,
    status: body.status,
    reviewerNotes: body.reviewerNotes ?? null,
    reviewedBy: session.profile.id,
  });

  if (reviewResult.error || !reviewResult.data) {
    return NextResponse.json(
      { error: reviewResult.error ?? 'Failed to review application.' },
      { status: 400 },
    );
  }

  await createAuditLog(session.client, {
    actor_id: session.profile.id,
    actor_role: session.profile.role,
    action: `doctor_application.${body.status}`,
    entity_type: 'doctor_applications',
    entity_id: body.applicationId,
    details: {
      doctor_id: body.doctorId,
      status: body.status,
    },
  });

  return NextResponse.json({ application: reviewResult.data }, { status: 200 });
}

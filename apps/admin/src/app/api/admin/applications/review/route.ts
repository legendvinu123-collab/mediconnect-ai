import { NextResponse } from 'next/server';
import {
  listDoctorApplicationHistory,
  reviewDoctorApplication,
  type AdminReviewActionStatus,
} from '@mediconnect/supabase';
import { verifyAdminServerSession } from '@/lib/admin-auth';

const ALLOWED_REVIEW_STATUSES: AdminReviewActionStatus[] = [
  'under_review',
  'additional_info_required',
  'approved',
  'rejected',
  'suspended',
];

interface ReviewRequestBody {
  applicationId?: string;
  doctorId?: string;
  profileId?: string;
  status?: AdminReviewActionStatus;
  officialRegistryVerified?: boolean;
  registryReference?: string | null;
  verificationNotes?: string | null;
  rejectionReason?: string | null;
  requestedDocumentsNote?: string | null;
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
    !ALLOWED_REVIEW_STATUSES.includes(body.status)
  ) {
    return NextResponse.json(
      {
        error:
          'applicationId, doctorId, and a valid admin review status are required.',
      },
      { status: 400 },
    );
  }

  if (body.status === 'approved' && body.officialRegistryVerified !== true) {
    return NextResponse.json(
      {
        error:
          'Official medical council/registry verification must be confirmed before approving a doctor.',
      },
      { status: 400 },
    );
  }

  if (body.status === 'rejected' && !body.rejectionReason?.trim()) {
    return NextResponse.json(
      { error: 'A rejection reason is required when rejecting an application.' },
      { status: 400 },
    );
  }

  if (
    body.status === 'additional_info_required' &&
    !body.requestedDocumentsNote?.trim()
  ) {
    return NextResponse.json(
      {
        error:
          'Please specify which additional documents or clarifications are required.',
      },
      { status: 400 },
    );
  }

  const reviewResult = await reviewDoctorApplication(session.client, {
    applicationId: body.applicationId,
    doctorId: body.doctorId,
    profileId: body.profileId,
    status: body.status,
    officialRegistryVerified: Boolean(body.officialRegistryVerified),
    registryReference: body.registryReference?.trim() || null,
    verificationNotes:
      body.verificationNotes?.trim() || body.reviewerNotes?.trim() || null,
    reviewerNotes:
      body.reviewerNotes?.trim() || body.verificationNotes?.trim() || null,
    rejectionReason: body.rejectionReason?.trim() || null,
    requestedDocumentsNote: body.requestedDocumentsNote?.trim() || null,
    reviewedBy: session.profile.id,
  });

  if (reviewResult.error || !reviewResult.data) {
    return NextResponse.json(
      { error: reviewResult.error ?? 'Failed to review application.' },
      { status: 400 },
    );
  }

  const historyResult = await listDoctorApplicationHistory(
    session.client,
    body.applicationId,
  );

  return NextResponse.json(
    {
      application: reviewResult.data,
      history: historyResult.data ?? [],
    },
    { status: 200 },
  );
}

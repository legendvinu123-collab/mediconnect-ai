import { NextResponse } from 'next/server';
import { verifyAdminServerSession } from '@/lib/admin-auth';

export async function GET() {
  const result = await verifyAdminServerSession();

  if (result.status === 'unconfigured' || result.status === 'unauthenticated') {
    return NextResponse.json(
      { authorized: false, error: result.reason },
      { status: 401 },
    );
  }

  if (result.status === 'forbidden') {
    return NextResponse.json(
      { authorized: false, error: result.reason },
      { status: 403 },
    );
  }

  return NextResponse.json(
    {
      authorized: true,
      profile: {
        id: result.profile.id,
        email: result.profile.email,
        full_name: result.profile.full_name,
        role: result.profile.role,
      },
    },
    { status: 200 },
  );
}

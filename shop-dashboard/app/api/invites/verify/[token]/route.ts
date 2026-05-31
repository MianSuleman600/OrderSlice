import { NextResponse } from 'next/server';

const backendOrigin = (process.env.BACKEND_ORIGIN ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000')
  .trim()
  .replace(/\/+$/, '')
  .replace(/\/api\/v1$/, '');

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await context.params;

    const response = await fetch(`${backendOrigin}/api/v1/invites/verify/${encodeURIComponent(token)}`, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    const payload = await response.json().catch(() => ({
      success: false,
      status: 'error',
      message: 'Unexpected response from backend',
    }));

    return NextResponse.json(payload, { status: response.status });
  } catch {
    return NextResponse.json(
      {
        success: false,
        status: 'error',
        message: 'Failed to verify invite link. Please try again.',
      },
      { status: 500 },
    );
  }
}

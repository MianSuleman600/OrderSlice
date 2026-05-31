import { NextResponse } from 'next/server';
import { createLeadSchema } from '@/src/features/leads/schemas/leadSchemas';

const backendOrigin = (process.env.BACKEND_ORIGIN ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000')
  .trim()
  .replace(/\/+$/, '')
  .replace(/\/api\/v1$/, '');

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createLeadSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          status: 'error',
          message: parsed.error.issues[0]?.message ?? 'Invalid request body',
        },
        { status: 400 },
      );
    }

    const response = await fetch(`${backendOrigin}/api/v1/leads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(parsed.data),
      cache: 'no-store',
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
        message: 'Failed to submit lead. Please try again.',
      },
      { status: 500 },
    );
  }
}

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/shared/db';

export const dynamic = 'force-dynamic';

/**
 * Liveness/readiness probe for deploy checks (tunnel, uptime monitors).
 * Returns 200 only when the web process can reach PostgreSQL and the
 * socket process answers on its local port. Reveals nothing beyond
 * up/down per component: no versions, no error details, no secrets.
 */
export async function GET() {
  let db = false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    db = true;
  } catch {
    db = false;
  }

  let socket = false;
  try {
    const port = process.env.SOCKET_PORT || '3001';
    const response = await fetch(
      `http://127.0.0.1:${port}/socket.io/?EIO=4&transport=polling`,
      { signal: AbortSignal.timeout(1500), cache: 'no-store' },
    );
    socket = response.ok;
  } catch {
    socket = false;
  }

  const ok = db && socket;
  return NextResponse.json(
    { ok, web: true, db, socket },
    { status: ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } },
  );
}

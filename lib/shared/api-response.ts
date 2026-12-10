import { NextResponse } from 'next/server';

export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
  };
};

/**
 * Builds a uniform JSON error response matching the ArWatcher API contract.
 *
 * @param status HTTP status code.
 * @param code Machine-readable error code.
 * @param message User-facing Indonesian error message.
 * @returns NextResponse with JSON error payload.
 */
export function apiError(status: number, code: string, message: string): NextResponse<ApiErrorBody> {
  return NextResponse.json({ error: { code, message } }, { status });
}

/**
 * Extracts best-effort client IP address from standard proxy headers for rate limiting.
 *
 * @param request Incoming HTTP Request object.
 * @returns Normalized IP string.
 */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return request.headers.get('x-real-ip')?.trim() || '127.0.0.1';
}

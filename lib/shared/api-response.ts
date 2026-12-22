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
 * Mengambil IP klien dari header request untuk rate limiting.
 *
 * Urutan kepercayaan:
 *   1. cf-connecting-ip (diisi Cloudflare, tidak bisa ditimpa klien)
 *   2. x-real-ip
 *   3. entri TERAKHIR x-forwarded-for
 *   4. fallback '127.0.0.1'
 *
 * Catatan: entri PERTAMA x-forwarded-for tidak dipercaya. Klien bisa
 * mengirim XFF palsu sendiri, lalu proxy (misalnya Cloudflare Tunnel)
 * menambahkan IP asli di belakangnya. Akibatnya entri pertama dikendalikan
 * klien. Entri terakhir adalah yang ditambahkan hop proxy terdekat.
 *
 * @param request Request masuk.
 * @returns Alamat IP klien, atau '127.0.0.1' kalau tidak ada yang bisa dipakai.
 */
export function getClientIp(request: Request): string {
  const cfIp = request.headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;

  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;

  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    const parts = forwardedFor
      .split(',')
      .map((part) => part.trim())
      .filter((part) => part.length > 0);
    const last = parts[parts.length - 1];
    if (last) return last;
  }

  return '127.0.0.1';
}

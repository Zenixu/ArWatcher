import { NextResponse } from 'next/server';
import { apiError } from '@/lib/shared/api-response';
import { SESSION_COOKIE_NAME } from '@/lib/shared/constants';
import { prisma } from '@/lib/shared/db';
import { getSessionCookieOptions, getSessionUser, signSessionToken } from '@/lib/auth/session';
import {
  DEFAULT_USER_PREFERENCES,
  preferencesSchema,
  profileSchema,
  type UserPreferences,
} from '@/lib/room/validation';

/**
 * Returns the signed-in user's editable profile and stored display preferences.
 *
 * @returns JSON containing profile fields and normalized preferences.
 */
export async function GET() {
  const session = await getSessionUser();
  if (!session) return apiError(401, 'UNAUTHENTICATED', 'Silakan login terlebih dahulu');

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, email: true, displayName: true, createdAt: true, preferences: true },
  });
  if (!user) return apiError(404, 'USER_NOT_FOUND', 'Akun tidak ditemukan');

  const stored = preferencesSchema.safeParse(user.preferences);
  return Response.json({
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      createdAt: user.createdAt.toISOString(),
    },
    preferences: stored.success ? stored.data : DEFAULT_USER_PREFERENCES,
  });
}

/**
 * Updates display name and/or display preferences, refreshing the session cookie when needed.
 *
 * @param request JSON body with optional `displayName` and `preferences`.
 * @returns JSON containing the updated profile and preferences.
 */
export async function PATCH(request: Request) {
  const session = await getSessionUser();
  if (!session) return apiError(401, 'UNAUTHENTICATED', 'Silakan login terlebih dahulu');

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(422, 'INVALID_INPUT', 'Body JSON tidak valid');
  }

  const input = body as { displayName?: unknown; preferences?: unknown };
  const name = profileSchema.partial().safeParse(
    input.displayName === undefined ? {} : { displayName: input.displayName },
  );
  if (!name.success) {
    return apiError(422, 'INVALID_INPUT', name.error.issues[0]?.message ?? 'Nama tidak valid');
  }

  let preferences: UserPreferences | null = null;
  if (input.preferences !== undefined) {
    const parsed = preferencesSchema.safeParse(input.preferences);
    if (!parsed.success) {
      return apiError(422, 'INVALID_INPUT', 'Preferensi tampilan tidak valid');
    }
    preferences = parsed.data;
  }

  const nextName = name.data.displayName ?? session.displayName;
  const user = await prisma.user.update({
    where: { id: session.userId },
    data: {
      displayName: nextName,
      ...(preferences ? { preferences: preferences as object } : {}),
    },
    select: { id: true, email: true, displayName: true, createdAt: true, preferences: true },
  });

  const storedPreferences = preferencesSchema.safeParse(user.preferences);

  const response = NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      createdAt: user.createdAt.toISOString(),
    },
    preferences: storedPreferences.success ? storedPreferences.data : DEFAULT_USER_PREFERENCES,
  });

  if (nextName !== session.displayName) {
    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      displayName: user.displayName,
      sessionVersion: session.sessionVersion,
    });
    response.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
  }

  return response;
}

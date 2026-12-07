import { NextResponse } from 'next/server';
import { apiError } from '@/lib/api-response';
import { ROOM_EXPIRY_HOURS } from '@/lib/constants';
import { prisma } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import {
  createRoomSchema,
  generateRoomCode,
  validateAndClassifyMediaUrl,
} from '@/lib/validation';

const MAX_CODE_ATTEMPTS = 5;

/**
 * Lists rooms the authenticated user has hosted or joined (excluding kicked memberships).
 *
 * @returns 200 `{ rooms }` ordered by most recently joined/created.
 */
export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return apiError(401, 'UNAUTHENTICATED', 'Silakan login terlebih dahulu');
  }

  // Close expired rooms owned or joined by this user lazily during list fetch.
  await prisma.room.updateMany({
    where: {
      status: 'active',
      expiresAt: { lt: new Date() },
      members: { some: { userId: user.userId } },
    },
    data: { status: 'closed', isPlaying: false },
  });

  const memberships = await prisma.roomMember.findMany({
    where: { userId: user.userId, kickedAt: null },
    orderBy: { joinedAt: 'desc' },
    take: 30,
    include: {
      room: {
        include: {
          host: { select: { displayName: true } },
          _count: { select: { bookmarks: true, messages: true, members: true } },
        },
      },
    },
  });

  const rooms = memberships.map((m) => ({
    code: m.room.code,
    title: m.room.title,
    visibility: m.room.visibility,
    mediaType: m.room.mediaType,
    status: m.room.status,
    role: m.role,
    hostName: m.room.host.displayName,
    bookmarkCount: m.room._count.bookmarks,
    messageCount: m.room._count.messages,
    memberCount: m.room._count.members,
    expiresAt: m.room.expiresAt.toISOString(),
    createdAt: m.room.createdAt.toISOString(),
  }));

  return NextResponse.json({ rooms });
}

/**
 * Creates a room, deriving mediaType on the server and enrolling the creator as host.
 * One host may own only one active room at a time.
 *
 * @param request HTTP POST request with `{ title, visibility, mediaUrl, legalConfirmed }`.
 * @returns 201 `{ code, title, visibility, mediaType, expiresAt }` or 401/409/422 JSON error.
 */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return apiError(401, 'UNAUTHENTICATED', 'Silakan login terlebih dahulu');
  }

  const activeHosted = await prisma.room.findFirst({
    where: { hostId: user.userId, status: 'active', expiresAt: { gt: new Date() } },
    select: { code: true },
  });
  if (activeHosted) {
    return apiError(
      409,
      'ACTIVE_ROOM_EXISTS',
      `Kamu masih punya room aktif (${activeHosted.code}). Tutup sesi itu dulu sebelum membuat room baru.`,
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(422, 'INVALID_INPUT', 'Body JSON tidak valid');
  }

  const parsed = createRoomSchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const code = issue?.path[0] === 'legalConfirmed' ? 'LEGAL_CONFIRM_REQUIRED' : 'INVALID_INPUT';
    return apiError(422, code, issue?.message ?? 'Input tidak valid');
  }

  const mediaCheck = validateAndClassifyMediaUrl(parsed.data.mediaUrl);
  if (!mediaCheck.ok) {
    return apiError(422, 'INVALID_MEDIA_URL', mediaCheck.message);
  }

  const expiresAt = new Date(Date.now() + ROOM_EXPIRY_HOURS * 60 * 60 * 1000);

  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt += 1) {
    const code = generateRoomCode();
    const exists = await prisma.room.findUnique({ where: { code }, select: { id: true } });
    if (exists) continue;

    const room = await prisma.room.create({
      data: {
        code,
        hostId: user.userId,
        title: parsed.data.title,
        visibility: parsed.data.visibility,
        mediaUrl: mediaCheck.data.mediaUrl,
        mediaType: mediaCheck.data.mediaType,
        expiresAt,
        members: {
          create: {
            userId: user.userId,
            role: 'host',
          },
        },
      },
      select: { code: true, title: true, visibility: true, mediaType: true, expiresAt: true },
    });

    return NextResponse.json(
      {
        code: room.code,
        title: room.title,
        visibility: room.visibility,
        mediaType: room.mediaType,
        expiresAt: room.expiresAt.toISOString(),
      },
      { status: 201 },
    );
  }

  return apiError(500, 'CODE_GENERATION_FAILED', 'Gagal membuat kode room unik');
}

import { prisma } from '../lib/shared/db';
import { hashPassword } from '../lib/auth/password';

const DEMO_HOST_EMAIL = 'demo@arwatcher.local';
const DEMO_GUEST_EMAIL = 'guest@arwatcher.local';
// The demo room has its own host so demo@ stays free to create a room (one active room per host).
const DEMO_ROOM_HOST_EMAIL = 'room@arwatcher.local';
// Demo account password comes from the environment, never from source.
// Set DEMO_ACCOUNT_PASSWORD in .env, then run `pnpm db:seed`: existing demo
// accounts get their password rotated to the new value. When the variable is
// unset or empty, demo seeding is skipped entirely (safe default for public
// deploys). Never commit a real value.
const DEMO_PASSWORD = process.env.DEMO_ACCOUNT_PASSWORD?.trim() || '';
const DEMO_ROOM_CODE = 'DEMK42';
const DEMO_EXPIRY_MS = 7 * 24 * 60 * 60 * 1000;

async function main(): Promise<void> {
  if (!DEMO_PASSWORD) {
    console.info(
      'Seed skipped: DEMO_ACCOUNT_PASSWORD is not set, so no demo accounts were created or rotated.',
    );
    return;
  }
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const demoMediaUrl = process.env.DEMO_VIDEO_URL?.trim() || '/demo/sample.mp4';

  const hostUser = await prisma.user.upsert({
    where: { email: DEMO_HOST_EMAIL },
    update: { displayName: 'Dimas (Host)', passwordHash },
    create: {
      email: DEMO_HOST_EMAIL,
      passwordHash,
      displayName: 'Dimas (Host)',
    },
  });

  const roomHostUser = await prisma.user.upsert({
    where: { email: DEMO_ROOM_HOST_EMAIL },
    update: { displayName: 'Dimas (Room Demo)', passwordHash },
    create: {
      email: DEMO_ROOM_HOST_EMAIL,
      passwordHash,
      displayName: 'Dimas (Room Demo)',
    },
  });

  const guestUser = await prisma.user.upsert({
    where: { email: DEMO_GUEST_EMAIL },
    update: { displayName: 'Rani (Guest)', passwordHash },
    create: {
      email: DEMO_GUEST_EMAIL,
      passwordHash,
      displayName: 'Rani (Guest)',
    },
  });

  const expiresAt = new Date(Date.now() + DEMO_EXPIRY_MS);
  const demoRoom = await prisma.room.upsert({
    where: { code: DEMO_ROOM_CODE },
    update: {
      hostId: roomHostUser.id,
      title: 'Room Demo Publik',
      visibility: 'public',
      status: 'active',
      mediaUrl: demoMediaUrl,
      mediaType: 'mp4',
      expiresAt,
    },
    create: {
      code: DEMO_ROOM_CODE,
      hostId: roomHostUser.id,
      title: 'Room Demo Publik',
      visibility: 'public',
      mediaUrl: demoMediaUrl,
      mediaType: 'mp4',
      isPlaying: false,
      positionSec: 0,
      status: 'active',
      expiresAt,
    },
  });

  // demo@ is a sandbox host: close leftovers so the next demo or test can create a room.
  await prisma.room.updateMany({
    where: { hostId: hostUser.id, status: 'active' },
    data: { status: 'closed', isPlaying: false },
  });

  await prisma.roomMember.upsert({
    where: { roomId_userId: { roomId: demoRoom.id, userId: roomHostUser.id } },
    update: { role: 'host', kickedAt: null, isMuted: false },
    create: { roomId: demoRoom.id, userId: roomHostUser.id, role: 'host' },
  });

  // demo@ can still open the demo room as a guest while it hosts its own rooms.
  await prisma.roomMember.upsert({
    where: { roomId_userId: { roomId: demoRoom.id, userId: hostUser.id } },
    update: { role: 'guest', kickedAt: null, isMuted: false },
    create: { roomId: demoRoom.id, userId: hostUser.id, role: 'guest' },
  });

  await prisma.roomMember.upsert({
    where: { roomId_userId: { roomId: demoRoom.id, userId: guestUser.id } },
    update: { role: 'guest', kickedAt: null, isMuted: false },
    create: { roomId: demoRoom.id, userId: guestUser.id, role: 'guest' },
  });

  const messageCount = await prisma.message.count({ where: { roomId: demoRoom.id } });
  if (messageCount === 0) {
    await prisma.message.createMany({
      data: [
        {
          roomId: demoRoom.id,
          userId: roomHostUser.id,
          body: 'Selamat datang di room demo DEMK42! Gunakan Tandai Momen untuk mencatat detik penting.',
        },
        {
          roomId: demoRoom.id,
          userId: guestUser.id,
          body: 'Siap, saya sudah mengikuti playback host.',
        },
      ],
    });
  }

  const bookmarkCount = await prisma.bookmark.count({ where: { roomId: demoRoom.id } });
  if (bookmarkCount === 0) {
    await prisma.bookmark.createMany({
      data: [
        {
          roomId: demoRoom.id,
          userId: roomHostUser.id,
          positionSec: 5,
          note: 'Pembukaan adegan Big Buck Bunny (CC-BY 3.0)',
        },
        {
          roomId: demoRoom.id,
          userId: guestUser.id,
          positionSec: 18,
          note: 'Titik uji sinkronisasi & diskusi frame',
        },
      ],
    });
  }

  console.info(
    `Seed complete: room ${DEMO_ROOM_CODE}, room host ${DEMO_ROOM_HOST_EMAIL}, demo ${DEMO_HOST_EMAIL}, guest ${DEMO_GUEST_EMAIL}`,
  );
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

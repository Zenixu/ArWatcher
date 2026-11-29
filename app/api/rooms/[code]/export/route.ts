import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { formatTimestampSec } from '@/lib/format';
import { authorizeRoomMemberRequest } from '@/lib/room-service';

type RouteContext = {
  params: Promise<{ code: string }>;
};

/**
 * Exports room metadata and Tandai Momen bookmarks as Markdown or JSON for post-session study notes.
 *
 * @param request Incoming HTTP GET request with optional `format=md|json` query param.
 * @param context Dynamic route params containing room code.
 * @returns Downloadable Markdown file or JSON export payload.
 */
export async function GET(request: Request, context: RouteContext) {
  const { code } = await context.params;
  const auth = await authorizeRoomMemberRequest(code);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const format = searchParams.get('format') === 'json' ? 'json' : 'md';

  const bookmarks = await prisma.bookmark.findMany({
    where: { roomId: auth.room.id },
    orderBy: [{ positionSec: 'asc' }, { createdAt: 'asc' }],
    include: { user: { select: { displayName: true } } },
  });

  if (format === 'json') {
    return NextResponse.json({
      room: {
        code: auth.room.code,
        mediaUrl: auth.room.mediaUrl,
        mediaType: auth.room.mediaType,
        status: auth.room.status,
        createdAt: auth.room.createdAt.toISOString(),
      },
      bookmarks: bookmarks.map((b) => ({
        timestamp: formatTimestampSec(b.positionSec),
        positionSec: b.positionSec,
        note: b.note,
        author: b.user.displayName,
        createdAt: b.createdAt.toISOString(),
      })),
    });
  }

  const lines = [
    `# Catatan ArWatcher — Room ${auth.room.code}`,
    '',
    `- **Sumber Video**: ${auth.room.mediaUrl} (${auth.room.mediaType})`,
    `- **Status Room**: ${auth.room.status}`,
    `- **Diekspor pada**: ${new Date().toISOString()}`,
    '',
    '## Penanda Momen (Tandai Momen)',
    '',
  ];

  if (bookmarks.length === 0) {
    lines.push('_Belum ada penanda momen pada sesi ini._');
  } else {
    for (const item of bookmarks) {
      lines.push(`- **[${formatTimestampSec(item.positionSec)}]** (${item.user.displayName}): ${item.note}`);
    }
  }

  const markdown = `${lines.join('\n')}\n`;
  return new NextResponse(markdown, {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Disposition': `attachment; filename="arwatcher-${auth.room.code}-notes.md"`,
    },
  });
}

import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function extractBearerToken(req: NextRequest): string | null {
  const header = req.headers.get('authorization') || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 20 ? token : null;
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ fileId: string }> }
) {
  const token = extractBearerToken(req);
  if (!token) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { fileId } = await context.params;
  if (!/^[a-zA-Z0-9_-]{10,120}$/.test(fileId)) {
    return NextResponse.json({ error: 'Invalid file ID' }, { status: 400 });
  }

  try {
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }
    );

    if (res.status === 401 || res.status === 403) {
      return NextResponse.json({ error: 'Google Drive session expired' }, { status: 401 });
    }
    if (!res.ok && res.status !== 204 && res.status !== 404) {
      return NextResponse.json({ error: 'Failed to delete file from Google Drive' }, { status: 502 });
    }

    return NextResponse.json({ deleted: true, fileId });
  } catch (err) {
    console.error('Drive delete error:', err);
    return NextResponse.json({ error: 'Unable to delete file from Google Drive' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { DRIVE_FOLDER_NAME } from '@/lib/video-catalog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type DriveFileItem = {
  id: string;
  name: string;
  webViewLink?: string;
  size?: string;
  modifiedTime?: string;
};

function extractBearerToken(req: NextRequest): string | null {
  const header = req.headers.get('authorization') || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 20 ? token : null;
}

async function findFolder(token: string): Promise<{ id: string; webViewLink?: string } | null> {
  const q = `mimeType='application/vnd.google-apps.folder' and name='${DRIVE_FOLDER_NAME.replace(/'/g, "\\'")}' and trashed=false`;
  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name,webViewLink)&pageSize=1`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (res.status === 401 || res.status === 403) {
    throw Object.assign(new Error('Unauthorized'), { status: res.status });
  }
  if (!res.ok) {
    throw new Error(`Drive folder lookup failed (${res.status})`);
  }
  const data = (await res.json()) as { files?: { id: string; webViewLink?: string }[] };
  return data.files?.[0] ?? null;
}

export async function GET(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!token) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const folder = await findFolder(token);
    if (!folder) {
      return NextResponse.json({
        folderId: null,
        folderName: DRIVE_FOLDER_NAME,
        folderUrl: null,
        files: [],
      });
    }

    const q = `'${folder.id}' in parents and trashed=false`;
    const listUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name,webViewLink,size,modifiedTime)&orderBy=modifiedTime desc&pageSize=100`;
    const listRes = await fetch(listUrl, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });

    if (listRes.status === 401 || listRes.status === 403) {
      return NextResponse.json({ error: 'Google Drive session expired' }, { status: 401 });
    }
    if (!listRes.ok) {
      return NextResponse.json({ error: 'Failed to list Google Drive files' }, { status: 502 });
    }

    const listData = (await listRes.json()) as { files?: DriveFileItem[] };
    return NextResponse.json({
      folderId: folder.id,
      folderName: DRIVE_FOLDER_NAME,
      folderUrl: folder.webViewLink || `https://drive.google.com/drive/folders/${folder.id}`,
      files: listData.files ?? [],
    });
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status;
    if (status === 401 || status === 403) {
      return NextResponse.json({ error: 'Google Drive session expired' }, { status: 401 });
    }
    console.error('Drive status error:', err);
    return NextResponse.json({ error: 'Unable to check Google Drive status' }, { status: 500 });
  }
}

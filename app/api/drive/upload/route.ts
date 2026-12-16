import fs from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { ALLOWED_VIDEO_FILES, DRIVE_FOLDER_NAME } from '@/lib/video-catalog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type DriveFileRecord = {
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

async function getOrCreateExportFolder(token: string): Promise<{ id: string; webViewLink: string }> {
  const q = `mimeType='application/vnd.google-apps.folder' and name='${DRIVE_FOLDER_NAME.replace(/'/g, "\\'")}' and trashed=false`;
  const searchUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name,webViewLink)&pageSize=1`;
  const searchRes = await fetch(searchUrl, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (searchRes.status === 401 || searchRes.status === 403) {
    throw Object.assign(new Error('Unauthorized'), { status: 401 });
  }
  if (!searchRes.ok) {
    throw new Error(`Drive folder search failed (${searchRes.status})`);
  }
  const searchData = (await searchRes.json()) as { files?: { id: string; webViewLink?: string }[] };
  if (searchData.files?.[0]?.id) {
    const f = searchData.files[0];
    return {
      id: f.id,
      webViewLink: f.webViewLink || `https://drive.google.com/drive/folders/${f.id}`,
    };
  }

  const createRes = await fetch(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: DRIVE_FOLDER_NAME,
        mimeType: 'application/vnd.google-apps.folder',
      }),
    }
  );
  if (createRes.status === 401 || createRes.status === 403) {
    throw Object.assign(new Error('Unauthorized'), { status: 401 });
  }
  if (!createRes.ok) {
    throw new Error(`Drive folder creation failed (${createRes.status})`);
  }
  const created = (await createRes.json()) as { id: string; webViewLink?: string };
  return {
    id: created.id,
    webViewLink: created.webViewLink || `https://drive.google.com/drive/folders/${created.id}`,
  };
}

async function findExistingFile(
  token: string,
  folderId: string,
  filename: string
): Promise<DriveFileRecord | null> {
  const safeName = filename.replace(/'/g, "\\'");
  const q = `'${folderId}' in parents and name='${safeName}' and trashed=false`;
  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name,webViewLink,size,modifiedTime)&pageSize=1`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { files?: DriveFileRecord[] };
  return data.files?.[0] ?? null;
}

export async function POST(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!token) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: { slug?: unknown; replaceExisting?: unknown };
  try {
    body = (await req.json()) as { slug?: unknown; replaceExisting?: unknown };
  } catch {
    return NextResponse.json({ error: 'Invalid request payload' }, { status: 400 });
  }

  const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
  const replaceExisting = body.replaceExisting === true;
  const filename = ALLOWED_VIDEO_FILES[slug];

  if (!filename) {
    return NextResponse.json({ error: 'Unknown video identifier' }, { status: 400 });
  }

  const filePath = path.join(process.cwd(), 'public', filename);
  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: 'Video file not found on server' }, { status: 404 });
  }

  try {
    const folder = await getOrCreateExportFolder(token);
    const existing = await findExistingFile(token, folder.id, filename);

    if (existing && !replaceExisting) {
      return NextResponse.json({
        status: 'already_uploaded',
        folderId: folder.id,
        folderUrl: folder.webViewLink,
        file: {
          ...existing,
          webViewLink: existing.webViewLink || `https://drive.google.com/file/d/${existing.id}/view`,
        },
      });
    }

    const fileBuffer = await fs.promises.readFile(filePath);
    const uploadEndpoint = existing
      ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existing.id)}?uploadType=resumable&fields=id,name,webViewLink,size,modifiedTime`
      : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,webViewLink,size,modifiedTime';

    const initMethod = existing ? 'PATCH' : 'POST';
    const metadata = existing
      ? { name: filename }
      : { name: filename, parents: [folder.id] };

    const initRes = await fetch(uploadEndpoint, {
      method: initMethod,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': 'video/mp4',
        'X-Upload-Content-Length': String(fileBuffer.byteLength),
      },
      body: JSON.stringify(metadata),
    });

    if (initRes.status === 401 || initRes.status === 403) {
      return NextResponse.json({ error: 'Google Drive session expired' }, { status: 401 });
    }
    const uploadUrl = initRes.headers.get('location');
    if (!initRes.ok || !uploadUrl) {
      return NextResponse.json(
        { error: `Failed to start Google Drive upload (${initRes.status})` },
        { status: 502 }
      );
    }

    const putRes = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': 'video/mp4',
        'Content-Length': String(fileBuffer.byteLength),
      },
      body: new Uint8Array(fileBuffer),
    });

    if (putRes.status === 401 || putRes.status === 403) {
      return NextResponse.json({ error: 'Google Drive session expired' }, { status: 401 });
    }
    if (!putRes.ok) {
      return NextResponse.json(
        { error: `Google Drive upload failed (${putRes.status})` },
        { status: 502 }
      );
    }

    const uploaded = (await putRes.json()) as DriveFileRecord;
    return NextResponse.json({
      status: existing ? 'replaced' : 'uploaded',
      folderId: folder.id,
      folderUrl: folder.webViewLink,
      file: {
        ...uploaded,
        webViewLink: uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`,
      },
    });
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status;
    if (status === 401 || status === 403) {
      return NextResponse.json({ error: 'Google Drive session expired' }, { status: 401 });
    }
    console.error('Drive upload error:', err);
    return NextResponse.json({ error: 'Unable to upload video to Google Drive' }, { status: 500 });
  }
}

export type UploadKind = 'video' | 'subtitle';

export type UploadResult = {
  url: string;
  kind: UploadKind;
  fileName: string;
  size: number;
  remuxed: boolean;
  durationSec?: number;
};

/**
 * Uploads a local file with real progress reporting via XMLHttpRequest.
 *
 * `fetch` cannot report upload progress, and movies can take minutes on slow links.
 *
 * @param file Browser File object.
 * @param kind Whether the file is a video or a subtitle.
 * @param onProgress Called with a 0–100 percentage while bytes are sent.
 * @returns Parsed server response containing the media URL.
 * @throws Error with the server-provided Indonesian message on failure.
 */
export function uploadLocalFile(
  file: File,
  kind: UploadKind,
  onProgress?: (percent: number) => void,
): Promise<UploadResult> {
  return new Promise((resolve, reject) => {
    const query = new URLSearchParams({ kind, name: file.name });
    const request = new XMLHttpRequest();
    request.open('POST', `/api/media/upload?${query.toString()}`);
    request.setRequestHeader('Content-Type', 'application/octet-stream');

    request.upload.addEventListener('progress', (event) => {
      if (!event.lengthComputable || !onProgress) return;
      onProgress(Math.round((event.loaded / event.total) * 100));
    });

    request.addEventListener('load', () => {
      const body = parseJson(request.responseText);
      if (request.status >= 200 && request.status < 300 && body?.url) {
        resolve(body as UploadResult);
        return;
      }
      reject(new Error(body?.error?.message || 'Upload gagal'));
    });

    request.addEventListener('error', () => reject(new Error('Koneksi terputus saat upload')));
    request.addEventListener('abort', () => reject(new Error('Upload dibatalkan')));

    request.send(file);
  });
}

type UploadResponseBody = UploadResult & { error?: { message?: string } };

/**
 * Parses a JSON response body without throwing on malformed output.
 *
 * @param raw Response text.
 * @returns Parsed body or null.
 */
function parseJson(raw: string): UploadResponseBody | null {
  try {
    return JSON.parse(raw) as UploadResponseBody;
  } catch {
    return null;
  }
}

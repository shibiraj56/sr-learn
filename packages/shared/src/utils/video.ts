export const VIDEO_PROVIDERS = ['YOUTUBE', 'GOOGLE_DRIVE'] as const;
export type VideoProvider = (typeof VIDEO_PROVIDERS)[number];

const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;
const GOOGLE_DRIVE_FILE_ID_REGEX = /^[A-Za-z0-9_-]{10,120}$/;

const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

const ALLOWED_DRIVE_HOSTS = new Set(['drive.google.com']);

export function extractYouTubeVideoId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_YOUTUBE_HOSTS.has(host)) {
    return null;
  }

  let candidate: string | null = null;

  if (host === 'youtu.be') {
    const seg = parsed.pathname.split('/').filter(Boolean)[0];
    candidate = seg ?? null;
  } else if (parsed.pathname === '/watch') {
    candidate = parsed.searchParams.get('v');
  } else if (parsed.pathname.startsWith('/embed/')) {
    candidate = parsed.pathname.split('/')[2] ?? null;
  } else if (parsed.pathname.startsWith('/shorts/')) {
    candidate = parsed.pathname.split('/')[2] ?? null;
  }

  if (!candidate || !YOUTUBE_ID_REGEX.test(candidate)) {
    return null;
  }

  return candidate;
}

export function extractGoogleDriveFileId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_DRIVE_HOSTS.has(host)) {
    return null;
  }

  // Standard safe format: https://drive.google.com/file/d/{FILE_ID}/view (or /preview or /edit)
  const segments = parsed.pathname.split('/').filter(Boolean);
  if (segments[0] !== 'file' || segments[1] !== 'd' || !segments[2]) {
    return null;
  }

  const candidate = segments[2];
  if (!GOOGLE_DRIVE_FILE_ID_REGEX.test(candidate)) {
    return null;
  }

  // Allow /file/d/{id}, /file/d/{id}/view, /file/d/{id}/preview
  const trailing = segments[3];
  if (trailing !== undefined && trailing !== 'view' && trailing !== 'preview') {
    return null;
  }
  if (segments.length > 4) {
    return null;
  }

  return candidate;
}

export function buildYouTubeCanonicalUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

export function buildYouTubeEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${videoId}`;
}

export function buildGoogleDriveCanonicalUrl(fileId: string): string {
  return `https://drive.google.com/file/d/${fileId}/view`;
}

export function buildGoogleDrivePreviewUrl(fileId: string): string {
  return `https://drive.google.com/file/d/${fileId}/preview`;
}

export function extractVideoIdForProvider(provider: VideoProvider, rawUrl: string): string | null {
  if (provider === 'YOUTUBE') {
    return extractYouTubeVideoId(rawUrl);
  }
  if (provider === 'GOOGLE_DRIVE') {
    return extractGoogleDriveFileId(rawUrl);
  }
  return null;
}

export function buildCanonicalVideoUrl(provider: VideoProvider, videoId: string): string {
  if (provider === 'GOOGLE_DRIVE') {
    return buildGoogleDriveCanonicalUrl(videoId);
  }
  return buildYouTubeCanonicalUrl(videoId);
}

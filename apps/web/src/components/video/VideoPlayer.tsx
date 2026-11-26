import type { VideoProvider } from '@sr-learn/shared';
import { GoogleDrivePlayer } from './GoogleDrivePlayer';
import { YouTubePlayer, type ProgressSyncPayload } from './YouTubePlayer';

export function VideoPlayer({
  provider,
  videoId,
  initialPositionSeconds = 0,
  readOnlyPreview = false,
  onProgressSync,
}: {
  provider: VideoProvider;
  videoId: string;
  initialPositionSeconds?: number;
  readOnlyPreview?: boolean;
  onProgressSync?: (payload: ProgressSyncPayload) => void | Promise<void>;
}) {
  if (provider === 'YOUTUBE') {
    return (
      <YouTubePlayer
        videoId={videoId}
        initialPositionSeconds={initialPositionSeconds}
        readOnlyPreview={readOnlyPreview}
        onProgressSync={onProgressSync}
      />
    );
  }

  if (provider === 'GOOGLE_DRIVE') {
    return <GoogleDrivePlayer videoId={videoId} />;
  }

  return (
    <div className="flex aspect-video w-full items-center justify-center rounded-2xl border border-zinc-200 bg-zinc-950 text-sm text-zinc-400">
      Unsupported video provider: {provider}
    </div>
  );
}

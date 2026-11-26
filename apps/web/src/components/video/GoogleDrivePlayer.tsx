import { useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { buildGoogleDrivePreviewUrl } from '@sr-learn/shared';

export function GoogleDrivePlayer({ videoId }: { videoId: string }) {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const previewUrl = buildGoogleDrivePreviewUrl(videoId);

  return (
    <div className="space-y-2">
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-950 shadow-sm">
        {isLoading && !hasError ? (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-zinc-950/80 text-xs text-zinc-300">
            <Loader2 className="h-6 w-6 animate-spin text-[#38BDF8]" />
            <span>Loading Google Drive video...</span>
          </div>
        ) : null}

        {hasError ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center text-sm text-zinc-300">
            <AlertTriangle className="h-7 w-7 text-amber-400" />
            <p className="font-semibold text-white">Unable to load Google Drive video</p>
            <p className="max-w-md text-xs text-zinc-400">
              This video may be restricted or unavailable for embedding. Ensure your Google account
              has access or contact your SR CODE LABS mentor.
            </p>
          </div>
        ) : (
          <>
            <iframe
              src={previewUrl}
              title="Google Drive Video Player"
              className="h-full w-full border-0"
              allow="autoplay; fullscreen"
              allowFullScreen
              referrerPolicy="no-referrer"
              sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
              onLoad={() => setIsLoading(false)}
              onError={() => {
                setIsLoading(false);
                setHasError(true);
              }}
            />
            {/* Visual & click-interception overlay covering Drive's top-right Pop-out button */}
            <div
              aria-hidden="true"
              data-testid="gdrive-popout-blocker"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              className="pointer-events-auto absolute top-0 right-0 z-20 h-12 w-14 select-none bg-zinc-950 sm:h-14 sm:w-16"
            />
          </>
        )}
      </div>

      <p className="text-xs text-zinc-500">
        If the video displays a permission prompt, ensure you are signed into an authorized Google
        account or ask your mentor to check sharing permissions.
      </p>
    </div>
  );
}

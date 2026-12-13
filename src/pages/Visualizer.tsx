import { useEffect, useRef, useState } from 'react';
import { useProgress } from '@react-three/drei';
import { Icon } from '../components/common/Icon';
import { RoomCanvas } from '../features/visualizer/canvas/RoomCanvas';
import { useDesignActions } from '../features/visualizer/hooks/useDesignActions';
import { livingRoom } from '../features/visualizer/rooms/livingRoom';
import { useAnnouncer } from '../features/visualizer/ui/announcer';
import { CanvasToolbar } from '../features/visualizer/ui/CanvasToolbar';
import { DesignTray } from '../features/visualizer/ui/DesignTray';
import { PreviewDialog } from '../features/visualizer/ui/PreviewDialog';
import { SurfaceDetails } from '../features/visualizer/ui/SurfaceDetails';
import { SurfaceList } from '../features/visualizer/ui/SurfaceList';
import { useVisualizerStore } from '../store/visualizerStore';
import type { Product } from '../types/catalogue';

function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') ?? c.getContext('webgl'));
  } catch {
    return false;
  }
}

function LoadingPill() {
  const { active } = useProgress();
  if (!active) return null;
  return (
    <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-overlay/80 px-4 py-1.5 text-xs text-on-overlay">
      Loading design…
    </div>
  );
}

function ResetRoomButton({ className = '' }: { className?: string }) {
  const hasDesigns = useVisualizerStore((s) => Object.keys(s.surfaces).length > 0);
  const { reset } = useDesignActions();
  return (
    <button
      type="button"
      disabled={!hasDesigns}
      onClick={() => {
        if (window.confirm('Remove all designs from this room?')) reset();
      }}
      className={`inline-flex items-center justify-center gap-2 rounded-md border border-line-strong px-4 py-2.5 text-sm text-foreground transition hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-40 ${className}`}
    >
      <Icon name="reset" className="size-4" /> Reset room
    </button>
  );
}

/** Mobile/tablet bottom sheet with the side-panel controls. */
function DetailsSheet({ open, onClose }: { open: boolean; onClose(): void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="mx-0 mt-auto mb-0 max-h-[80dvh] w-full max-w-none rounded-t-2xl bg-background p-0 text-foreground backdrop:bg-overlay/40"
    >
      <div className="px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-neutral" aria-hidden="true" />
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl">Surface details</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-10 place-items-center rounded-full hover:bg-surface-muted">
            <Icon name="close" />
          </button>
        </div>
        <SurfaceDetails />
        <ResetRoomButton className="mt-6 w-full" />
      </div>
    </dialog>
  );
}

export default function VisualizerPage() {
  const room = livingRoom;
  const stageRef = useRef<HTMLDivElement>(null);
  const [preview, setPreview] = useState<Product | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [webgl] = useState(hasWebGL);
  const selectedLabel = useVisualizerStore((s) => room.surfaces.find((x) => x.id === s.selectedSurfaceId)?.label);
  const message = useAnnouncer((s) => s.message);

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line px-4 sm:px-6">
        <img src="/brand/logo.png" alt="" className="h-8 w-auto" />
        <span className="font-display text-xl font-semibold tracking-wide text-foreground">United Arts</span>
        <span className="mx-2 hidden h-5 w-px bg-line-strong sm:block" aria-hidden="true" />
        <h1 className="hidden text-sm text-foreground-muted sm:block">Design Your Space · {room.name}</h1>
      </header>

      <div className="flex min-h-0 flex-1">
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="border-b border-line lg:hidden">
            <SurfaceList room={room} variant="tabs" />
          </div>

          <div ref={stageRef} className="relative min-h-[45dvh] flex-1 touch-none bg-surface-muted">
            {webgl ? (
              <RoomCanvas room={room} />
            ) : (
              <div className="grid size-full place-items-center p-8 text-center text-sm text-foreground-muted">
                Your browser cannot show the 3D room (WebGL is not available). You can still browse every design below.
              </div>
            )}

            {selectedLabel && (
              <div className="pointer-events-none absolute top-3 left-3 rounded-full bg-background/95 px-3.5 py-1.5 text-label shadow-sm ring-1 ring-line sm:top-4 sm:left-4">
                <span className="text-foreground-subtle">Customizing </span>
                <span className="font-semibold text-highlight">{selectedLabel}</span>
              </div>
            )}
            <div className="absolute top-3 right-3 sm:top-4 sm:right-4">
              <CanvasToolbar fullscreenTarget={stageRef} />
            </div>
            <button
              type="button"
              onClick={() => setDetailsOpen(true)}
              className="absolute bottom-3 left-3 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-label text-on-primary shadow-md lg:hidden"
            >
              <Icon name="sliders" className="size-4" /> Details
            </button>
            <p className="pointer-events-none absolute right-4 bottom-3 hidden text-xs text-foreground-muted/80 md:block">
              Drag to look around · Scroll to zoom · Click a wall, the ceiling or the partition to select it
            </p>
            <LoadingPill />
          </div>

          <DesignTray onPreview={setPreview} />
        </main>

        <aside className="hidden w-[22rem] shrink-0 flex-col overflow-y-auto border-l border-line bg-surface/60 lg:flex" aria-label="Customization">
          <div className="border-b border-line p-6">
            <p className="text-caption tracking-[0.18em] text-foreground-subtle uppercase">Room</p>
            <p className="mt-1 font-display text-2xl">{room.name}</p>
            <p className="mt-0.5 text-xs text-foreground-subtle">More rooms coming soon</p>
          </div>
          <div className="border-b border-line p-6">
            <p className="mb-3 text-caption tracking-[0.18em] text-foreground-subtle uppercase">Surfaces</p>
            <SurfaceList room={room} />
          </div>
          <div className="flex-1 p-6">
            <p className="mb-3 text-caption tracking-[0.18em] text-foreground-subtle uppercase">Applied design</p>
            <SurfaceDetails />
          </div>
          <div className="border-t border-line p-6">
            <ResetRoomButton className="w-full" />
          </div>
        </aside>
      </div>

      <PreviewDialog product={preview} onClose={() => setPreview(null)} />
      <DetailsSheet open={detailsOpen} onClose={() => setDetailsOpen(false)} />
      <div aria-live="polite" className="sr-only">
        {message}
      </div>
    </div>
  );
}

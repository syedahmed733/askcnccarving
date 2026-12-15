import { useEffect, useRef, useState, type RefObject } from 'react';
import { useProgress } from '@react-three/drei';
import { Icon } from '../../components/common/Icon';
import { openSharedConfiguration } from '../quotation/configLink';
import { QuotationDialog, RequestQuotationButton } from '../quotation/QuotationDialog';
import { RoomCanvas } from './canvas/RoomCanvas';
import { useDesignActions } from './hooks/useDesignActions';
import { livingRoom } from './rooms/livingRoom';
import { useAnnouncer } from './ui/announcer';
import { CanvasToolbar } from './ui/CanvasToolbar';
import { DesignTray } from './ui/DesignTray';
import { PreviewDialog } from './ui/PreviewDialog';
import { SurfaceDetails } from './ui/SurfaceDetails';
import { SurfaceList } from './ui/SurfaceList';
import { useVisualizerStore } from '../../store/visualizerStore';
import type { Product } from '../../types/catalogue';

// A link from a quotation request (?design=...) opens the customer's room.
openSharedConfiguration(useVisualizerStore.getState().loadConfiguration);

let webglSupport: boolean | undefined;

/**
 * Checked once per page load. The test context is released straight away: browsers keep
 * only about 16 live WebGL contexts and drop the oldest (the 3D scene on screen) beyond that.
 */
function hasWebGL(): boolean {
  if (webglSupport !== undefined) return webglSupport;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') ?? c.getContext('webgl');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    webglSupport = !!gl;
  } catch {
    webglSupport = false;
  }
  return webglSupport;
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

/**
 * The room sits in a scrolling page, so the camera only takes the mouse wheel and touch
 * gestures after the visitor clicks into it. Scrolling it mostly out of view hands them
 * back to the page.
 */
function useExploreMode(ref: RefObject<HTMLElement | null>) {
  const [active, setActive] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !active) return;
    const io = new IntersectionObserver(([e]) => e.intersectionRatio < 0.4 && setActive(false), { threshold: [0, 0.4] });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, active]);
  return { active, start: () => setActive(true) };
}

/** The 3D room tool as a section of the home page. Fills the height of its container. */
export default function VisualizerSection() {
  const room = livingRoom;
  const stageRef = useRef<HTMLDivElement>(null);
  const [preview, setPreview] = useState<Product | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [webgl] = useState(hasWebGL);
  const selectedLabel = useVisualizerStore((s) => room.surfaces.find((x) => x.id === s.selectedSurfaceId)?.label);
  const message = useAnnouncer((s) => s.message);
  const exploring = useExploreMode(stageRef);

  return (
    <div className="flex h-full flex-col bg-background text-foreground">
      <div className="flex h-14 shrink-0 items-center gap-3 border-b border-line px-4 sm:px-6">
        <h2 id="visualizer-title" className="font-display text-xl font-semibold">
          Design your space
        </h2>
        <span className="mx-1 h-5 w-px bg-line-strong" aria-hidden="true" />
        <p className="text-sm text-foreground-muted">{room.name}</p>
      </div>

      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="border-b border-line lg:hidden">
            <SurfaceList room={room} variant="tabs" />
          </div>

          <div ref={stageRef} className={`relative min-h-[45dvh] flex-1 bg-surface-muted ${exploring.active ? 'touch-none' : ''}`}>
            {webgl ? (
              <RoomCanvas room={room} />
            ) : (
              <div className="grid size-full place-items-center p-8 text-center text-sm text-foreground-muted">
                Your browser cannot show the 3D room (WebGL is not available). You can still browse every design below.
              </div>
            )}
            {webgl && !exploring.active && (
              // Until the visitor clicks, scrolling and swiping over the room move the page
              // instead of zooming or turning the camera.
              <button
                type="button"
                onClick={exploring.start}
                className="group absolute inset-0 grid cursor-pointer place-items-center bg-overlay/10 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-highlight"
              >
                <span className="rounded-full bg-background/95 px-5 py-2.5 text-sm font-medium text-foreground shadow-md ring-1 ring-line transition group-hover:bg-background">
                  Click to explore the room in 3D
                </span>
              </button>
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
            <div className="absolute bottom-3 left-3 flex gap-2 lg:hidden">
              <button
                type="button"
                onClick={() => setDetailsOpen(true)}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-label text-on-primary shadow-md"
              >
                <Icon name="sliders" className="size-4" /> Details
              </button>
              <RequestQuotationButton
                room={room}
                onClick={() => setQuoteOpen(true)}
                pill
              />
            </div>
            {exploring.active && (
              <p className="pointer-events-none absolute right-4 bottom-3 hidden text-xs text-foreground-muted/80 md:block">
                Drag to look around · Scroll to zoom · Click a wall, the ceiling or the partition to select it
              </p>
            )}
            <LoadingPill />
          </div>

          <DesignTray onPreview={setPreview} />
        </div>

        <aside className="relative hidden w-[22rem] shrink-0 flex-col overflow-y-auto border-l border-line bg-surface/60 lg:flex" aria-label="Customization">
          <div className="border-b border-line p-6">
            <p className="text-caption tracking-[0.18em] text-foreground-subtle uppercase">Room</p>
            <p className="mt-1 font-display text-2xl">{room.name}</p>
            <p className="mt-0.5 text-xs text-foreground-subtle">More rooms coming soon</p>
          </div>
          <div className="border-b border-line p-6">
            <p className="mb-3 text-caption tracking-[0.18em] text-foreground-subtle uppercase">Surfaces</p>
            <SurfaceList room={room} />
            <RequestQuotationButton room={room} onClick={() => setQuoteOpen(true)} className="mt-4 w-full" />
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
      <QuotationDialog room={room} open={quoteOpen} onClose={() => setQuoteOpen(false)} />
      <div aria-live="polite" className="sr-only">
        {message}
      </div>
    </div>
  );
}

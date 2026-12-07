import { catalogueService } from '../../../services/catalogueService';
import { useVisualizerStore } from '../../../store/visualizerStore';
import type { RoomDefinition } from '../../../types/visualizer';

/**
 * Keyboard- and touch-friendly way to pick a surface (the 3D canvas is not the only way).
 * `tabs` renders a horizontal strip for small screens.
 */
export function SurfaceList({ room, variant = 'list' }: { room: RoomDefinition; variant?: 'list' | 'tabs' }) {
  const selectedId = useVisualizerStore((s) => s.selectedSurfaceId);
  const surfaces = useVisualizerStore((s) => s.surfaces);
  const selectSurface = useVisualizerStore((s) => s.selectSurface);

  if (variant === 'tabs') {
    return (
      <div role="tablist" aria-label="Room surfaces" className="flex gap-2 overflow-x-auto px-4 py-2 [scrollbar-width:none]">
        {room.surfaces.map((s) => {
          const active = s.id === selectedId;
          const code = surfaces[s.id] && catalogueService.getProduct(surfaces[s.id]!.productId)?.code;
          return (
            <button
              key={s.id}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => selectSurface(s.id)}
              className={`shrink-0 rounded-full border px-3.5 py-2 text-label transition ${
                active ? 'border-highlight bg-highlight text-on-highlight' : 'border-line bg-surface text-foreground-muted'
              }`}
            >
              {s.label}
              {code && <span className={`ml-1.5 text-caption ${active ? 'text-on-highlight/80' : 'text-foreground-subtle'}`}>{code}</span>}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <ul className="space-y-1.5">
      {room.surfaces.map((s) => {
        const active = s.id === selectedId;
        const product = surfaces[s.id] && catalogueService.getProduct(surfaces[s.id]!.productId);
        return (
          <li key={s.id}>
            <button
              type="button"
              aria-pressed={active}
              onClick={() => selectSurface(s.id)}
              className={`flex w-full items-center gap-3 rounded-md border px-3 py-2.5 text-left transition focus-visible:outline-2 focus-visible:outline-highlight ${
                active ? 'border-highlight bg-highlight/8' : 'border-transparent hover:bg-surface-muted'
              }`}
            >
              <span className="size-9 shrink-0 overflow-hidden rounded-sm bg-surface-muted ring-1 ring-line">
                {product && <img src={product.thumb} alt="" className="size-full object-cover" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block text-sm ${active ? 'font-semibold text-foreground' : 'text-foreground'}`}>{s.label}</span>
                <span className="block truncate text-xs text-foreground-subtle">
                  {product ? `${product.code} · ${product.name}` : 'Plain finish'}
                </span>
              </span>
              {active && <span className="text-caption font-medium tracking-wide text-highlight uppercase">Editing</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

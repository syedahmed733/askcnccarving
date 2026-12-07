import { useCallback, useMemo, useState } from 'react';
import { catalogueService } from '../../../services/catalogueService';
import { useVisualizerStore } from '../../../store/visualizerStore';
import type { CategoryId, Product } from '../../../types/catalogue';
import { useDesignActions } from '../hooks/useDesignActions';
import { getSurface } from '../rooms/livingRoom';
import { DesignSlider } from './DesignSlider';

type Filter = CategoryId | 'all';

/** Bottom panel: category chips and the design slider for the selected surface. */
export function DesignTray({ onPreview }: { onPreview(product: Product): void }) {
  const selectedId = useVisualizerStore((s) => s.selectedSurfaceId);
  const activeProductId = useVisualizerStore((s) => (selectedId ? s.surfaces[selectedId]?.productId : undefined));
  const { apply } = useDesignActions();
  const [filter, setFilter] = useState<Filter>('all');

  const surface = selectedId ? getSurface(selectedId) : null;
  const surfaceType = surface?.type ?? 'wall';

  const compatible = useMemo(() => catalogueService.getDesigns({ surfaceType }), [surfaceType]);
  const chips = useMemo(
    () =>
      catalogueService
        .getCategories()
        .map((c) => ({ ...c, count: compatible.filter((p) => p.categoryId === c.id).length }))
        .filter((c) => c.count > 0),
    [compatible],
  );
  // A category may not exist for the new surface type (e.g. wave boards on the ceiling).
  const effective: Filter = filter !== 'all' && chips.some((c) => c.id === filter) ? filter : 'all';
  const designs = effective === 'all' ? compatible : compatible.filter((p) => p.categoryId === effective);

  const onSelect = useCallback(
    (p: Product) => {
      const target = useVisualizerStore.getState().selectedSurfaceId ?? 'front-wall';
      apply(target, p.id);
    },
    [apply],
  );

  const chip = (active: boolean) =>
    `shrink-0 rounded-full px-3.5 py-1.5 text-label transition focus-visible:outline-2 focus-visible:outline-highlight ${
      active ? 'bg-primary text-on-primary' : 'bg-surface-muted text-foreground-muted hover:bg-surface-strong hover:text-foreground'
    }`;

  return (
    <section aria-label="Designs" className="border-t border-line bg-background pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="flex items-center gap-3 px-4 sm:px-6">
        <p className="hidden shrink-0 text-label text-foreground-muted md:block">
          Designs for <span className="font-semibold text-foreground">{surface?.label ?? 'Front Wall'}</span>
        </p>
        <div className="flex min-w-0 flex-1 gap-2 overflow-x-auto [scrollbar-width:none]" role="group" aria-label="Filter by category">
          <button type="button" className={chip(effective === 'all')} aria-pressed={effective === 'all'} onClick={() => setFilter('all')}>
            All <span className="opacity-60">{compatible.length}</span>
          </button>
          {chips.map((c) => (
            <button
              key={c.id}
              type="button"
              className={chip(effective === c.id)}
              aria-pressed={effective === c.id}
              onClick={() => setFilter(c.id)}
            >
              {c.shortName} <span className="opacity-60">{c.count}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="mt-3">
        {/* Remount on filter/surface change so the strip starts at the first design. */}
        <DesignSlider
          key={`${surfaceType}-${effective}`}
          designs={designs}
          activeProductId={activeProductId}
          onSelect={onSelect}
          onPreview={onPreview}
        />
      </div>
    </section>
  );
}

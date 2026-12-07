import { useEffect, useRef } from 'react';
import { Icon } from '../../../components/common/Icon';
import { catalogueService } from '../../../services/catalogueService';
import { useVisualizerStore } from '../../../store/visualizerStore';
import type { Product } from '../../../types/catalogue';
import { useDesignActions } from '../hooks/useDesignActions';
import { getSurface } from '../rooms/livingRoom';

/** Larger look at a design before applying it. Uses the native <dialog> for focus and Escape handling. */
export function PreviewDialog({ product, onClose }: { product: Product | null; onClose(): void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const selectedId = useVisualizerStore((s) => s.selectedSurfaceId) ?? 'front-wall';
  const { apply } = useDesignActions();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (product && !d.open) d.showModal();
    if (!product && d.open) d.close();
  }, [product]);

  const surface = getSurface(selectedId);
  const category = product ? catalogueService.getCategory(product.categoryId) : undefined;
  const compatible = product ? catalogueService.isCompatible(product.id, surface.type) : false;

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="m-auto w-[min(56rem,calc(100%-2rem))] rounded-xl bg-background p-0 text-foreground shadow-2xl backdrop:bg-overlay/50 backdrop:backdrop-blur-sm"
    >
      {product && (
        <div className="grid gap-0 md:grid-cols-[1.2fr_1fr]">
          <div className="grid max-h-[60dvh] place-items-center bg-surface-muted p-6 md:max-h-[80dvh]">
            <img src={product.image} alt={`${product.name} ${product.code}`} className="max-h-[52dvh] w-auto object-contain md:max-h-[72dvh]" />
          </div>
          <div className="flex flex-col p-6 md:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs tracking-[0.18em] text-secondary uppercase">{category?.name}</p>
                <h2 className="mt-1 font-display text-3xl font-medium">{product.code}</h2>
                <p className="text-foreground-muted">{product.name}</p>
              </div>
              <button type="button" onClick={onClose} aria-label="Close preview" className="grid size-10 place-items-center rounded-full hover:bg-surface-muted">
                <Icon name="close" />
              </button>
            </div>
            <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              <dt className="text-foreground-subtle">Material</dt>
              <dd>{product.material ?? 'On request'}</dd>
              <dt className="text-foreground-subtle">Sizes</dt>
              <dd>{product.sizes?.join(', ') ?? 'On request'}</dd>
              <dt className="text-foreground-subtle">Thickness</dt>
              <dd>{product.thickness?.join(', ') ?? 'On request'}</dd>
              {product.customizable && (
                <>
                  <dt className="text-foreground-subtle">Customization</dt>
                  <dd>Custom design, size and thickness available</dd>
                </>
              )}
            </dl>
            <div className="mt-auto pt-8">
              <button
                type="button"
                disabled={!compatible}
                onClick={() => {
                  if (apply(selectedId, product.id)) onClose();
                }}
                className="w-full rounded-md bg-primary px-5 py-3 text-sm font-medium text-on-primary transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:bg-neutral"
              >
                {compatible ? `Apply to ${surface.label}` : `Not available for the ${surface.label.toLowerCase()}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}

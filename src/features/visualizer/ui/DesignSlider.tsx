import { useCallback, useEffect, useState } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import { WheelGesturesPlugin } from 'embla-carousel-wheel-gestures';
import { Icon } from '../../../components/common/Icon';
import type { Product } from '../../../types/catalogue';
import { DesignCard } from './DesignCard';

interface Props {
  designs: Product[];
  activeProductId: string | undefined;
  onSelect(product: Product): void;
  onPreview(product: Product): void;
}

const wheel = [WheelGesturesPlugin()];

/**
 * Horizontal design strip. Embla handles mouse drag, touch swipe and trackpad/wheel,
 * and suppresses the click that ends a drag so swiping never applies a design.
 */
export function DesignSlider({ designs, activeProductId, onSelect, onPreview }: Props) {
  const [viewportRef, api] = useEmblaCarousel(
    { dragFree: true, align: 'start', containScroll: 'trimSnaps', slidesToScroll: 'auto' },
    wheel,
  );
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const update = useCallback(() => {
    if (!api) return;
    setCanPrev(api.canScrollPrev());
    setCanNext(api.canScrollNext());
  }, [api]);

  useEffect(() => {
    if (!api) return;
    update();
    api.on('select', update).on('reInit', update).on('scroll', update);
    return () => {
      api.off('select', update).off('reInit', update).off('scroll', update);
    };
  }, [api, update]);

  const arrow =
    'absolute top-[38%] z-10 hidden size-10 -translate-y-1/2 place-items-center rounded-full bg-background text-foreground shadow-md ring-1 ring-line transition hover:bg-surface disabled:pointer-events-none disabled:opacity-0 sm:grid';

  return (
    <div className="relative">
      <div ref={viewportRef} className="overflow-hidden px-4 sm:px-6" aria-roledescription="carousel">
        <div className="flex touch-pan-y gap-3 py-1 sm:gap-4">
          {designs.map((p) => (
            <DesignCard
              key={p.id}
              product={p}
              active={p.id === activeProductId}
              onSelect={onSelect}
              onPreview={onPreview}
            />
          ))}
        </div>
      </div>
      <button type="button" className={`${arrow} left-2`} onClick={() => api?.scrollPrev()} disabled={!canPrev} aria-label="Previous designs">
        <Icon name="chevronLeft" />
      </button>
      <button type="button" className={`${arrow} right-2`} onClick={() => api?.scrollNext()} disabled={!canNext} aria-label="Next designs">
        <Icon name="chevronRight" />
      </button>
    </div>
  );
}

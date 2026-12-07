import { memo } from 'react';
import { Icon } from '../../../components/common/Icon';
import type { Product } from '../../../types/catalogue';
import { preloadDesign } from '../canvas/DesignLayer';

interface Props {
  product: Product;
  active: boolean;
  onSelect(product: Product): void;
  onPreview(product: Product): void;
}

export const DesignCard = memo(function DesignCard({ product, active, onSelect, onPreview }: Props) {
  const preload = () => preloadDesign(product.design);

  return (
    <div className="relative w-[7.25rem] shrink-0 sm:w-36" data-product-id={product.id}>
      <button
        type="button"
        onClick={() => onSelect(product)}
        onPointerEnter={preload}
        onFocus={preload}
        aria-pressed={active}
        aria-label={`Apply ${product.name} ${product.code}`}
        className="group block w-full rounded-md text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
      >
        <div
          className={`aspect-[4/5] overflow-hidden rounded-md bg-surface-muted transition ${
            active ? 'ring-2 ring-highlight ring-offset-2 ring-offset-background' : 'ring-1 ring-line group-hover:ring-line-strong'
          }`}
        >
          <img
            src={product.thumb}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            className="size-full object-contain p-2 transition duration-300 group-hover:scale-[1.03]"
          />
        </div>
        <div className="mt-2 flex items-center gap-1.5">
          <span className="text-label font-semibold tracking-wide text-foreground">{product.code}</span>
          {active && <span className="size-1.5 rounded-full bg-highlight" aria-hidden="true" />}
        </div>
        <div className="truncate text-xs text-foreground-muted">{product.name}</div>
        {product.material && <div className="text-caption text-foreground-subtle">{product.material}</div>}
      </button>
      <button
        type="button"
        onClick={() => onPreview(product)}
        aria-label={`Preview ${product.code}`}
        className="absolute top-1.5 right-1.5 grid size-8 place-items-center rounded-full bg-background/90 text-foreground-muted shadow-sm backdrop-blur transition hover:text-foreground focus-visible:outline-2 focus-visible:outline-highlight"
      >
        <Icon name="eye" className="size-4" />
      </button>
    </div>
  );
});

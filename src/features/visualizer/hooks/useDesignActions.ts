import { useCallback } from 'react';
import { catalogueService } from '../../../services/catalogueService';
import { useVisualizerStore } from '../../../store/visualizerStore';
import type { Product, SurfaceType } from '../../../types/catalogue';
import type { DesignOptions, SurfaceId } from '../../../types/visualizer';
import { getSurface } from '../rooms/livingRoom';
import { useAnnouncer } from '../ui/announcer';

/** Starting layout and finish for a design, following how each product type is usually installed. */
export function defaultOptions(product: Product, surfaceType: SurfaceType): DesignOptions {
  // One walnut board filling the frame, lit from behind, as joinery room dividers are usually made.
  if (surfaceType === 'partition') return { layout: 'full', panelCount: 1, finish: 'walnut', backlight: true };
  const ceiling = surfaceType === 'ceiling';
  switch (product.categoryId) {
    case 'mdf-grill-boards':
    case 'acrylic-grill-work':
      return ceiling
        ? { layout: 'full', panelCount: 3, finish: 'white', backlight: true }
        : { layout: 'panels', panelCount: 3, finish: 'white', backlight: true };
    case 'sandstone':
      return { layout: ceiling ? 'full' : 'panels', panelCount: 1, finish: 'natural', backlight: true };
    // A carved ceiling border glows by default; the downlights that used to sit on it are gone.
    case 'mdf-3d-boards':
      return { layout: 'full', panelCount: 3, finish: 'white', backlight: ceiling };
    default:
      return { layout: 'full', panelCount: 3, finish: 'natural', backlight: ceiling };
  }
}

/**
 * Catalogue-aware wrappers around the store actions. The store itself only
 * knows product IDs; compatibility checks, defaults and messages live here.
 */
export function useDesignActions() {
  const applyDesign = useVisualizerStore((s) => s.applyDesign);
  const removeDesign = useVisualizerStore((s) => s.removeDesign);
  const resetAll = useVisualizerStore((s) => s.resetAll);
  const announce = useAnnouncer((s) => s.announce);

  const apply = useCallback(
    (surfaceId: SurfaceId, productId: string): boolean => {
      const surface = getSurface(surfaceId);
      const product = catalogueService.getProduct(productId);
      if (!product?.design || !catalogueService.isCompatible(productId, surface.type)) {
        announce(`${product?.code ?? 'This design'} is not available for the ${surface.label.toLowerCase()}.`);
        return false;
      }

      // Sliding through designs of the same type keeps the customer's layout, finish and lighting.
      const current = useVisualizerStore.getState().surfaces[surfaceId];
      const currentKind = current && catalogueService.getProduct(current.productId)?.design?.kind;
      const options: DesignOptions =
        current && currentKind === product.design.kind
          ? {
              layout: current.layout,
              panelCount: current.panelCount,
              finish: current.finish,
              finishColor: current.finishColor,
              backlight: current.backlight,
            }
          : defaultOptions(product, surface.type);

      applyDesign(surfaceId, productId, options);
      announce(`${surface.label}: ${product.name} ${product.code} applied.`);
      return true;
    },
    [applyDesign, announce],
  );

  const remove = useCallback(
    (surfaceId: SurfaceId) => {
      removeDesign(surfaceId);
      announce(`${getSurface(surfaceId).label}: design removed.`);
    },
    [removeDesign, announce],
  );

  const reset = useCallback(() => {
    resetAll();
    announce('All designs removed from the room.');
  }, [resetAll, announce]);

  return { apply, remove, reset };
}

import { describe, expect, it } from 'vitest';
import { catalogueService } from './catalogueService';

describe('catalogue data', () => {
  const products = catalogueService.getProducts();

  it('has unique product IDs and codes', () => {
    expect(new Set(products.map((p) => p.id)).size).toBe(products.length);
    expect(new Set(products.map((p) => p.code)).size).toBe(products.length);
  });

  it('every product belongs to a known category', () => {
    for (const p of products) expect(catalogueService.getCategory(p.categoryId), p.id).toBeDefined();
  });

  it('does not invent specifications: sizes and thickness stay empty until verified', () => {
    for (const p of products) {
      expect(p.sizes, p.id).toBeNull();
      expect(p.thickness, p.id).toBeNull();
    }
  });

  it('visualizer designs have the texture their kind needs and a positive tile size', () => {
    for (const p of catalogueService.getDesigns()) {
      const d = p.design!;
      if (d.kind === 'grill') expect(d.alpha, p.id).toBeTruthy();
      else expect(d.color, p.id).toBeTruthy();
      expect(d.tileSize.width).toBeGreaterThan(0);
      expect(d.tileSize.height).toBeGreaterThan(0);
    }
  });

  it('filters designs by surface type', () => {
    const ceiling = catalogueService.getDesigns({ surfaceType: 'ceiling' });
    expect(ceiling.length).toBeGreaterThan(0);
    expect(ceiling.every((p) => p.surfaces.includes('ceiling'))).toBe(true);
    expect(catalogueService.isCompatible('ASK-3001', 'ceiling')).toBe(false); // wave boards: walls only
    expect(catalogueService.isCompatible('ASK-067', 'ceiling')).toBe(true);
    expect(catalogueService.isCompatible('ASK-7001', 'wall')).toBe(false); // mirror frames: not a surface finish
  });

  it('offers every cut-out board, and only cut-out boards, for the partition', () => {
    const partition = catalogueService.getDesigns({ surfaceType: 'partition' });
    const grills = catalogueService.getDesigns().filter((p) => p.design?.kind === 'grill');
    expect(partition.length).toBeGreaterThan(0);
    expect(partition.map((p) => p.id)).toEqual(grills.map((p) => p.id));
    expect(catalogueService.isCompatible('ASK-118', 'partition')).toBe(true); // MDF grill board
    expect(catalogueService.isCompatible('ASK-3001', 'partition')).toBe(false); // wave board: solid relief
  });
});

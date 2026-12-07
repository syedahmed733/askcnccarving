import { beforeEach, describe, expect, it } from 'vitest';
import { createStore, type StoreApi } from 'zustand/vanilla';
import type { DesignOptions } from '../types/visualizer';
import { createVisualizerState, migratePersisted, type VisualizerState } from './visualizerStore';

let store: StoreApi<VisualizerState>;
const s = () => store.getState();
const PANELS: DesignOptions = { layout: 'panels', panelCount: 3, finish: 'white', backlight: true };
const FULL: DesignOptions = { layout: 'full', panelCount: 3, finish: 'natural', backlight: false };

beforeEach(() => {
  store = createStore<VisualizerState>()(createVisualizerState);
});

describe('visualizer store', () => {
  it('starts with the front wall selected and no designs', () => {
    expect(s().selectedSurfaceId).toBe('front-wall');
    expect(s().surfaces).toEqual({});
    expect(s().paints).toEqual({});
  });

  it('applies different designs to different surfaces', () => {
    s().applyDesign('front-wall', 'ASK-067', PANELS);
    s().applyDesign('ceiling', 'ASK-4005', FULL);
    expect(s().surfaces['front-wall']).toMatchObject({ productId: 'ASK-067', ...PANELS, scale: 1, rotation: 0 });
    expect(s().surfaces.ceiling).toMatchObject({ productId: 'ASK-4005', ...FULL });
  });

  it('changing one surface does not affect other surfaces', () => {
    s().applyDesign('front-wall', 'ASK-067', PANELS);
    s().applyDesign('left-wall', 'ASK-3001', FULL);
    s().applyDesign('ceiling', 'ASK-4005', FULL);
    s().setPaint('left-wall', 'sage');
    const left = s().surfaces['left-wall'];
    const ceiling = s().surfaces.ceiling;

    s().applyDesign('front-wall', 'ASK-090', PANELS); // replace
    s().updateDesign('front-wall', { scale: 1.5, rotation: 90, panelCount: 1, finish: 'gold', backlight: false });
    s().setPaint('front-wall', 'charcoal');
    s().removeDesign('right-wall'); // empty surface: no-op

    expect(s().surfaces['front-wall']).toEqual({
      productId: 'ASK-090',
      scale: 1.5,
      rotation: 90,
      layout: 'panels',
      panelCount: 1,
      finish: 'gold',
      backlight: false,
    });
    // Same object references: untouched surfaces are not even copied.
    expect(s().surfaces['left-wall']).toBe(left);
    expect(s().surfaces.ceiling).toBe(ceiling);
    expect(s().paints['left-wall']).toBe('sage');
  });

  it('removing a design leaves the others and the paint in place', () => {
    s().applyDesign('front-wall', 'ASK-067', PANELS);
    s().applyDesign('ceiling', 'ASK-4005', FULL);
    s().setPaint('front-wall', 'charcoal');
    s().removeDesign('front-wall');
    expect(s().surfaces['front-wall']).toBeUndefined();
    expect(s().surfaces.ceiling?.productId).toBe('ASK-4005');
    expect(s().paints['front-wall']).toBe('charcoal');
  });

  it('replacing a design resets size and direction and uses the given options', () => {
    s().applyDesign('back-wall', 'ASK-001', PANELS);
    s().updateDesign('back-wall', { scale: 2, rotation: 90 });
    s().applyDesign('back-wall', 'ASK-002', { ...PANELS, finish: 'walnut' });
    expect(s().surfaces['back-wall']).toMatchObject({ productId: 'ASK-002', scale: 1, rotation: 0, finish: 'walnut' });
  });

  it('applying a design selects that surface', () => {
    s().applyDesign('ceiling', 'ASK-4005', FULL);
    expect(s().selectedSurfaceId).toBe('ceiling');
  });

  it('clamps size and ignores updates to empty surfaces', () => {
    s().applyDesign('front-wall', 'ASK-067', PANELS);
    s().updateDesign('front-wall', { scale: 10 });
    expect(s().surfaces['front-wall']?.scale).toBe(2);
    s().updateDesign('front-wall', { scale: 0.01 });
    expect(s().surfaces['front-wall']?.scale).toBe(0.5);
    s().updateDesign('left-wall', { scale: 1.2, backlight: true });
    expect(s().surfaces['left-wall']).toBeUndefined();
  });

  it('resets all surfaces and paints', () => {
    s().applyDesign('front-wall', 'ASK-067', PANELS);
    s().setPaint('ceiling', 'navy');
    s().resetAll();
    expect(s().surfaces).toEqual({});
    expect(s().paints).toEqual({});
  });
});

describe('saved room migration', () => {
  it('renames old UA product codes to ASK and keeps every other setting', () => {
    const saved = {
      roomId: 'living-room',
      surfaces: {
        'front-wall': { productId: 'UA-067', scale: 1.2, rotation: 90, ...PANELS },
        ceiling: { productId: 'UA-4005', scale: 1, rotation: 0, ...FULL },
      },
      paints: { ceiling: 'navy' },
    };
    const out = migratePersisted(saved, 2);
    expect(out.surfaces?.['front-wall']).toEqual({ productId: 'ASK-067', scale: 1.2, rotation: 90, ...PANELS });
    expect(out.surfaces?.ceiling?.productId).toBe('ASK-4005');
    expect(out.paints).toEqual({ ceiling: 'navy' });
  });

  it('fills design options for rooms saved before version 2', () => {
    const out = migratePersisted({ surfaces: { 'left-wall': { productId: 'UA-3001', scale: 1, rotation: 0 } } }, 1);
    expect(out.surfaces?.['left-wall']).toMatchObject({ productId: 'ASK-3001', layout: 'full', finish: 'white' });
    expect(out.paints).toEqual({});
  });

  it('leaves current-version rooms unchanged', () => {
    const saved = { surfaces: { 'back-wall': { productId: 'ASK-001', scale: 1, rotation: 0, ...PANELS } }, paints: {} };
    expect(migratePersisted(saved, 3)).toEqual(saved);
  });
});

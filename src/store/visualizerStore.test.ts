import { beforeEach, describe, expect, it } from 'vitest';
import { createStore, type StoreApi } from 'zustand/vanilla';
import type { DesignOptions } from '../types/visualizer';
import {
  DEFAULT_PARTITION_MOUNT,
  DEFAULT_PARTITION_SIZE,
  PARTITION_ALONG_LIMITS,
  PARTITION_DEFAULT_ALONG,
  PARTITION_LIMITS,
} from '../features/visualizer/rooms/livingRoom';
import { createVisualizerState, migratePersisted, toConfiguration, type VisualizerState } from './visualizerStore';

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

  it('stores a custom wall colour and a custom finish colour per surface', () => {
    s().applyDesign('front-wall', 'ASK-067', PANELS);
    s().applyDesign('left-wall', 'ASK-3001', FULL);
    s().setPaint('front-wall', '#405060');
    s().updateDesign('front-wall', { finish: 'custom', finishColor: '#aa3322' });
    expect(s().paints['front-wall']).toBe('#405060');
    expect(s().surfaces['front-wall']).toMatchObject({ finish: 'custom', finishColor: '#aa3322' });
    expect(s().surfaces['left-wall']?.finishColor).toBeUndefined();
    // Back to a preset: the custom colour is kept for the next time it is picked.
    s().updateDesign('front-wall', { finish: 'white' });
    expect(s().surfaces['front-wall']).toMatchObject({ finish: 'white', finishColor: '#aa3322' });
  });

  it('resets all surfaces, paints and the partition size', () => {
    s().applyDesign('front-wall', 'ASK-067', PANELS);
    s().setPaint('ceiling', 'navy');
    s().setPartitionSize({ width: 2 });
    s().resetAll();
    expect(s().surfaces).toEqual({});
    expect(s().paints).toEqual({});
    expect(s().partitionSize).toEqual(DEFAULT_PARTITION_SIZE);
  });

  it('sets the partition width and height separately, within the limits', () => {
    s().setPartitionSize({ width: 1.8 });
    expect(s().partitionSize).toEqual({ width: 1.8, height: DEFAULT_PARTITION_SIZE.height });
    s().setPartitionSize({ height: 5 });
    expect(s().partitionSize).toEqual({ width: 1.8, height: PARTITION_LIMITS.height.max });
  });

  it('keeps the partition size in a shared configuration', () => {
    s().setPartitionSize({ width: 1.5, height: 2.2 });
    const config = toConfiguration(s());
    s().resetAll();
    s().loadConfiguration(config);
    expect(s().partitionSize).toEqual({ width: 1.5, height: 2.2 });
    // Older configurations have no size: default.
    s().loadConfiguration({ ...config, partitionSize: undefined });
    expect(s().partitionSize).toEqual(DEFAULT_PARTITION_SIZE);
  });

  it('moves the partition along its wall and onto other walls', () => {
    s().setPartitionMount({ along: 3 });
    expect(s().partitionMount).toEqual({ wall: 'right', along: 3 });
    // Another wall without a position: that wall's default place.
    s().setPartitionMount({ wall: 'front' });
    expect(s().partitionMount).toEqual({ wall: 'front', along: PARTITION_DEFAULT_ALONG.front });
    s().setPartitionMount({ wall: 'back', along: 50 });
    expect(s().partitionMount).toEqual({ wall: 'back', along: PARTITION_ALONG_LIMITS.back.max });
  });

  it('moves a widened partition along its wall when it would reach into furniture', () => {
    // On the front wall next to the plant: at 2.4 m wide it would reach the end of the sofa.
    s().setPartitionMount({ wall: 'front', along: 1.2 });
    expect(s().partitionMount).toEqual({ wall: 'front', along: 1.2 });
    s().setPartitionSize({ width: 2.4 });
    expect(s().partitionMount.wall).toBe('front');
    expect(s().partitionMount.along).toBeGreaterThan(1.2);
    const kept = s().partitionMount;
    // A change that does not move it keeps the same object, so the camera stays put.
    s().setPartitionSize({ height: 2 });
    expect(s().partitionMount).toBe(kept);
  });

  it('keeps the partition place in a shared configuration and resets it', () => {
    s().setPartitionMount({ wall: 'left', along: 4.8 });
    const config = toConfiguration(s());
    s().resetAll();
    expect(s().partitionMount).toEqual(DEFAULT_PARTITION_MOUNT);
    s().loadConfiguration(config);
    expect(s().partitionMount).toEqual({ wall: 'left', along: 4.8 });
    // Older configurations have no place: on the right wall, as before.
    s().loadConfiguration({ ...config, partitionMount: undefined });
    expect(s().partitionMount).toEqual(DEFAULT_PARTITION_MOUNT);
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

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { FrameGovernor } from '../../../lib/frameGovernor';
import { useQuality } from './quality';

/** How long the room keeps drawing after it first appears, so the start-up level can be found. */
const RAMP_MS = 6000;

/**
 * Adapts the room's quality level to the frame rate.
 *
 * The room only draws when something changes. Right after it appears it draws for a few
 * seconds on its own and climbs one level at a time while frames stay smooth; after that
 * the level is checked whenever the camera moves, and drops when frames stay slow.
 * Mount inside the canvas once the room is shown.
 */
export function QualityGovernor() {
  const invalidate = useThree((s) => s.invalidate);
  const locked = useQuality((s) => s.locked);
  const governor = useMemo(() => {
    const { levels, level } = useQuality.getState();
    return new FrameGovernor({ levels: levels.length, start: level });
  }, []);
  const last = useRef(0);
  const rampUntil = useRef(0);

  useEffect(() => {
    rampUntil.current = performance.now() + RAMP_MS;
    invalidate();
  }, [invalidate]);

  useFrame(() => {
    if (locked) return;
    const now = performance.now();
    const before = governor.level;
    const change = last.current ? governor.frame(now - last.current, now) : null;
    last.current = now;
    if (change !== null) {
      useQuality.getState().setLevel(change);
      // A step down ends the start-up climb: this device has found its level.
      if (change < before) rampUntil.current = 0;
    }
    if (now < rampUntil.current && governor.canUpgrade) invalidate();
  });

  return null;
}

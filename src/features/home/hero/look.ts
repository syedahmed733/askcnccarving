import { sceneTheme } from '../../../theme/scene';

/**
 * Colours of the CNC machine and the MDF sheet in the hero animation.
 * These are scene materials, not interface colours; the machine's accent
 * parts follow the brand colour (--color-secondary) through sceneTheme.
 */
export const machineLook = {
  accent: sceneTheme.accent,
  /** Powder-coated steel stand and bed. */
  frame: '#2f3337',
  aluminium: '#c3c7cb',
  steel: '#b4bac0',
  /** Servo motors, drag chains, spindle cap. */
  black: '#17181a',
  spindle: '#dadde0',
  carbide: '#8d949a',
  hose: '#3d4c5c',
  spoilboard: '#9a7852',
  mdf: '#c9a173',
  mdfEdge: '#b88e60',
  dust: '#ecd9b8',
  mirror: '#e8eef2',
} as const;

import { WebGLRenderer, type WebGLRendererParameters } from 'three';

/** What R3F passes to a renderer factory: its default options and the canvas. */
type CanvasDefaults = Omit<WebGLRendererParameters, 'canvas'> & { canvas: HTMLCanvasElement | OffscreenCanvas };

/**
 * Renderer factory for a `<Canvas gl={...}>`.
 *
 * three.js checks every shader for errors by default. The check waits until the GPU driver
 * has finished compiling it, which blocks the page and defeats `compileAsync`. Errors still
 * show while developing; the production build skips the check.
 */
export function createRenderer(params: WebGLRendererParameters = {}) {
  return (defaults: CanvasDefaults) => {
    const renderer = new WebGLRenderer({ ...defaults, ...params });
    renderer.debug.checkShaderErrors = import.meta.env.DEV;
    return renderer;
  };
}

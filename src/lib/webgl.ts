let webglSupport: boolean | undefined;

/**
 * True when the browser can draw WebGL. Checked once per page load. The test context is
 * released straight away: browsers keep only about 16 live WebGL contexts and drop the
 * oldest (a 3D scene on screen) beyond that.
 */
export function hasWebGL(): boolean {
  if (webglSupport !== undefined) return webglSupport;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') ?? c.getContext('webgl');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    webglSupport = !!gl;
  } catch {
    webglSupport = false;
  }
  return webglSupport;
}

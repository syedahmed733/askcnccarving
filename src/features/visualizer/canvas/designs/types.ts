import type { DesignTexture, SurfaceType } from '../../../../types/catalogue';
import type { AppliedDesign } from '../../../../types/visualizer';
import type { Size2 } from '../../materials/textureTransform';

export interface DesignProps {
  design: DesignTexture;
  applied: AppliedDesign;
  surfaceSize: Size2;
  /** Opening in the middle of the surface. When set, the design is laid as framed boards around it. */
  surfaceHole?: Size2;
  surfaceType: SurfaceType;
  /** Paint colour of the surface behind the design, as `#rrggbb`. */
  wallColor: string;
}

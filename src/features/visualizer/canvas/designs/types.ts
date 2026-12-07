import type { DesignTexture, SurfaceType } from '../../../../types/catalogue';
import type { AppliedDesign } from '../../../../types/visualizer';
import type { Size2 } from '../../materials/textureTransform';

export interface DesignProps {
  design: DesignTexture;
  applied: AppliedDesign;
  surfaceSize: Size2;
  surfaceType: SurfaceType;
}

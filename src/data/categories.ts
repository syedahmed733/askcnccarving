import type { Category } from '../types/catalogue';

// Category names follow the United Arts catalogue. Sub-types come from the
// project brief and are used for browsing only, not as product specifications.
export const categories: Category[] = [
  {
    id: 'mdf-grill-boards',
    name: 'MDF Grill Boards',
    shortName: 'MDF Grill',
    subTypes: ['Floral', 'Geometric', 'Traditional', 'Modern', 'Nature-inspired'],
    order: 1,
  },
  {
    id: 'mdf-3d-boards',
    name: 'MDF 3D Boards',
    shortName: '3D Boards',
    subTypes: ['Geometric 3D', 'Textured', 'Raised decorative'],
    order: 2,
  },
  {
    id: 'mdf-wave-boards',
    name: 'MDF Wave Boards',
    shortName: 'Wave Boards',
    subTypes: ['Wave', 'Curved', 'Linear and fluted', 'Textured wave'],
    order: 3,
  },
  {
    id: 'sandstone',
    name: 'Sandstone',
    shortName: 'Sandstone',
    subTypes: ['Floral carving', 'Decorative relief', 'Geometric carved', 'Customized'],
    order: 4,
  },
  {
    id: 'acrylic-grill-work',
    name: 'Acrylic Grill Work',
    shortName: 'Acrylic Grill',
    subTypes: ['Decorative acrylic', 'Geometric', 'Floral', 'Contemporary'],
    order: 5,
  },
  {
    id: '3d-mirror-frames',
    name: '3D Mirror Frames',
    shortName: 'Mirror Frames',
    subTypes: ['Decorative', 'Oval', 'Rectangular', 'Artistic'],
    order: 6,
  },
];

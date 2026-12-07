# Source folders

```
src/
├─ theme/                 UI/UX: colours, fonts, radius, shadows, motion (see theme/README.md)
├─ app/                   App shell (App.tsx); routing and providers go here
├─ pages/                 One file per page/route (Visualizer.tsx, later Home, Products ...)
├─ components/
│  └─ common/             Small reusable pieces used by any page (Icon, later Button, Modal)
├─ features/
│  └─ visualizer/         Everything for the 3D room tool
│     ├─ canvas/          Three.js scene: room, surfaces, lights, effects, camera
│     │  └─ designs/      How a product is drawn on a surface (grill cut-outs, relief)
│     ├─ materials/       Finishes, paints, texture sizing and panel layout maths (+ tests)
│     ├─ rooms/           Room definitions (sizes, surfaces, camera views)
│     ├─ hooks/           Catalogue-aware actions (apply, remove, reset)
│     └─ ui/              HTML controls around the canvas (slider, side panel, dialogs)
├─ store/                 Zustand state (visualizerStore) and its tests
├─ services/              Data access (catalogueService); later an API can sit behind it
├─ data/                  Catalogue data generated from the PDF (products.json, categories)
├─ types/                 Shared TypeScript types
└─ main.tsx               Entry point: loads the theme and mounts the app
```

Where to put new code:

- A new page: `pages/` plus its sections in `features/<feature>/`.
- A piece used by several features: `components/common/`.
- Anything visual that should change with the brand: `theme/`.

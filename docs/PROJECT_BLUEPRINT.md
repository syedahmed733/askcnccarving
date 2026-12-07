# Interactive Wall & Ceiling Design Website
## Project Requirements, Technical Design & Development Plan

| | |
|---|---|
| **Project type** | Customer-facing product showcase + interactive 3D wall and ceiling design visualizer |
| **Industry** | Architectural decorative panels and interior design (CNC carving, MDF panels, grills, 3D boards, sandstone) |
| **Primary goal** | Let customers preview decorative wall and ceiling designs inside a virtual room before requesting a quotation |
| **Stack** | React + TypeScript + Vite (latest) + Tailwind CSS + Three.js / React Three Fiber |
| **Tagline** | **"See Your Design Before It's Installed."** |
| **Document status** | Draft v1.0, for review by the business owner before development starts |

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Objectives](#2-objectives)
3. [Website Structure](#3-website-structure)
4. [Product Catalogue](#4-product-catalogue)
5. [Interactive 3D Room Visualizer](#5-interactive-3d-room-visualizer)
6. [Product Detail Page](#6-product-detail-page)
7. [Customer Enquiry System](#7-customer-enquiry-system)
8. [Save and Share Design](#8-save-and-share-design)
9. [UI/UX Design Requirements](#9-uiux-design-requirements)
10. [Technology Stack](#10-technology-stack)
11. [Project Architecture](#11-project-architecture)
12. [Data Model (TypeScript Types)](#12-data-model-typescript-types)
13. [Visualizer Technical Design](#13-visualizer-technical-design)
14. [Catalogue PDF to Website Asset Pipeline](#14-catalogue-pdf-to-website-asset-pipeline)
15. [Performance Considerations](#15-performance-considerations)
16. [Mandatory Development Execution Order](#16-mandatory-development-execution-order)
17. [Testing Strategy](#17-testing-strategy)
18. [Functional Rules (Must Always Hold)](#18-functional-rules-must-always-hold)
19. [MVP Scope and Future Releases](#19-mvp-scope-and-future-releases)
20. [Open Questions for the Business Owner](#20-open-questions-for-the-business-owner)
21. [Instructions for the Development AI](#21-instructions-for-the-development-ai)

---

## 1. Project Overview

Build a modern, premium, responsive website for a decorative interior products business. The business specializes in CNC carving, MDF panels, decorative grills, 3D boards, sandstone carving and related architectural products.

The website is more than a product catalogue. Its main feature is an **Interactive 3D Wall & Ceiling Design Visualizer** where customers can:

- Explore decorative designs.
- Pick a room and select a wall or the ceiling.
- Slide through available designs.
- Apply designs to individual room surfaces and see the change instantly.
- Combine different designs on different surfaces.
- Inspect the final room appearance.
- Submit an enquiry for the selected designs.

---

## 2. Objectives

1. Create an attractive, professional product showcase.
2. Organize products into clear categories.
3. Make browsing and selecting designs easy.
4. Build an interactive room visualization experience.
5. Let customers experiment with design combinations.
6. Generate customer enquiries based on selected products.
7. Make the whole website responsive on desktop, tablet and mobile.

---

## 3. Website Structure

### 3.1 Pages and Routes

| Page | Route | Purpose |
|---|---|---|
| Home | `/` | Introduce the business and showcase products |
| All Products | `/products` | Browse all products with category filters |
| Category | `/products/:categorySlug` | Products in one category |
| Product Detail | `/products/:categorySlug/:productCode` | Full product information |
| Visualizer | `/visualizer` | 3D room design tool. Accepts `?product=<code>` and shared-design parameters |
| Enquiry | `/enquiry` | Quotation request form, pre-filled from the visualizer or a product |
| About | `/about` | Company story, craftsmanship, services |
| Contact | `/contact` | Contact details, map, general enquiry |
| Not Found | `*` | 404 page with links back to products and visualizer |

No login is required anywhere on the site.

### 3.2 Home Page Sections (in order)

1. **Hero**: large room photograph or a live render, headline, primary CTA **"Design Your Space"** (to `/visualizer`), secondary CTA **"Explore Designs"** (to `/products`).
2. **Company introduction**: short paragraph and key facts (only verified facts).
3. **Product categories**: large image tiles for each category.
4. **Featured designs**: hand-picked products.
5. **Visualizer introduction**: short explanation in three steps (choose room, pick surface, apply design) with a preview image or video.
6. **Popular wall designs**.
7. **Popular ceiling designs**.
8. **Why choose us**.
9. **Customization services**: custom sizes, custom patterns, CNC carving to customer drawings (wording to be confirmed by the business).
10. **Contact and enquiry**: phone, WhatsApp, email, address, short enquiry form.

---

## 4. Product Catalogue

### 4.1 Main Categories

| # | Category | Sub-types | Usable in visualizer |
|---|---|---|---|
| 1 | **Acrylic Grill Work** | Decorative acrylic, geometric, floral, contemporary grill | Walls (ceiling to be confirmed) |
| 2 | **MDF Wave Boards** | Wave, curved, linear/fluted, textured wave | Walls |
| 3 | **MDF 3D Boards** | Geometric 3D, textured, raised decorative | Walls, ceiling |
| 4 | **MDF Grill Boards** | Floral, geometric, traditional, modern, nature-inspired | Walls, ceiling |
| 5 | **Sandstone** | Floral carving, relief, geometric carved, custom | Walls |
| 6 | **3D Mirror Frames** | Decorative, oval, rectangular, artistic | Not in MVP (objects, not surface finishes) |

The "Usable in visualizer" column is a proposal. The business owner must confirm which products are suitable for which surfaces (see [Section 20](#20-open-questions-for-the-business-owner)).

### 4.2 Other Products (listed in the catalogue)

Corian (Solid Surface), ACP Sheets, Acrylic Sheets, Shera Boards, Stainless Steel Sheets, Mild Steel Sheets, Foam Boards, Veneer, MDF Dual Grill Boards, MDF Wave Grill Boards.

These appear on the website as product pages and in a "Materials & Other Products" section. MDF Dual Grill Boards and MDF Wave Grill Boards can also be offered in the visualizer once textures are prepared.

### 4.3 Catalogue Data Rules

- The supplied PDF catalogue is the only initial source of product data.
- **Do not invent prices, dimensions, thickness or technical specifications.**
- A field that the catalogue does not provide stays empty (`null`). The UI then shows "Available on request" or hides the field.
- A product code such as `UA 067` is a catalogue identifier. It does not confirm any technical specification.
- Every product record carries a `verified` flag that the business sets after review.

---

## 5. Interactive 3D Room Visualizer

This is the most important feature of the project.

### 5.1 Room Selection

| Room | Release |
|---|---|
| Living Room | MVP |
| Bedroom | Release 2 |
| Dining Room | Release 2 |
| Office Room | Release 2 |

- Each room is real 3D geometry with furniture, lighting and shadows.
- Customers can rotate and zoom the view within limits that keep the camera inside the room.
- Switching rooms keeps the designs applied to surfaces with the same ID (for example, the ceiling design carries over) where the surface exists in the new room.

### 5.2 Selectable Surfaces

| Surface ID | Label | Type |
|---|---|---|
| `front-wall` | Front Wall | wall |
| `left-wall` | Left Wall | wall |
| `right-wall` | Right Wall | wall |
| `back-wall` | Back Wall | wall |
| `ceiling` | Ceiling | ceiling |

- Surfaces can be selected by clicking/tapping in the 3D room or from a surface list in the side panel.
- Hovering a surface shows a light highlight. The selected surface shows a stronger highlight (tinted overlay plus edge outline).
- The side panel and a label in the canvas always show the surface being customized.
- Selecting a surface moves the camera smoothly to a view that faces it. The back wall and ceiling are only visible after this camera move, so the move is required, not optional.

### 5.3 Design Selection Slider

A horizontal slider at the bottom of the visualizer.

Each design card shows:
- Design thumbnail.
- Product name.
- Product code.
- Material.
- Preview (eye) button that opens a larger image.

Behaviour:
- Scrolls with mouse drag, trackpad, mouse wheel, arrow buttons, keyboard and touch swipe.
- Category filter chips above the slider (MDF Grill, 3D Boards, Wave Boards, Sandstone, Acrylic Grill).
- Only designs compatible with the selected surface type are shown (wall vs ceiling).
- Clicking or tapping a card applies it to the selected surface.
- The card applied to the selected surface is marked as active.
- A drag gesture on the slider must not be mistaken for a click.

### 5.4 Drag-and-Drop Application

- The customer can drag a card from the slider and drop it onto any wall or the ceiling in the 3D room.
- While dragging, the surface under the pointer is highlighted.
- On drop, the design applies to that surface and that surface becomes selected.
- The design fits the surface automatically, keeping the correct aspect ratio and pattern repetition.
- Works with mouse and touch. On touch devices, tap-to-apply remains the primary method; drag is an extra.

Surface actions:

| Action | Behaviour |
|---|---|
| Apply | Applies a design to an empty surface |
| Replace / Change | Applies a new design to a surface that already has one |
| Remove | Clears the design and restores the plain painted finish |
| Adjust scale | Slider changes pattern size (for example 50% to 200%) |
| Rotate pattern | 0° / 90° for patterns that have a direction (wave, fluted) |
| Reset room | Clears all surfaces after a confirmation prompt |
| Undo / Redo | Steps back and forward through changes (recommended for MVP, small cost) |

### 5.5 Wall Customization

- Select an individual wall.
- Browse wall designs: MDF grill, MDF 3D, wave boards, sandstone, acrylic grill.
- Change one wall without affecting any other surface.

### 5.6 Ceiling Customization

- Select the ceiling.
- Browse designs marked as ceiling-compatible.
- Change the ceiling design independently.
- Preview ceiling and wall combinations together.

### 5.7 Live Preview

Every change updates the room immediately (target: under 100 ms after the texture is cached, under 1 s on first load of a texture, with a loading indicator on the surface).

Reference flow:
1. Customer opens the Living Room.
2. Customer selects the Front Wall.
3. Customer slides through MDF Grill designs.
4. Customer selects a design. The front wall updates.
5. Customer selects the Ceiling.
6. Customer applies a second design.
7. The room shows both designs.

Changing one surface never removes or alters designs on other surfaces.

### 5.8 Final Design Preview

- Full-screen mode (browser Fullscreen API with a fallback to a full-viewport overlay on iOS).
- Free rotate and zoom.
- Summary list: each surface, its product name, code, category and material.
- Actions: Reset, Save design, Download image, Share, Request quotation.

---

## 6. Product Detail Page

Displays:
- Product name, product code, category.
- Main image and gallery (where available).
- Material, available sizes, thickness (only if the catalogue provides them).
- Customization availability.
- Description.
- Related products from the same category.

Example (catalogue identification only, not a confirmed specification):

```
Product Name: MDF Grill Board
Product Code: UA 067
Material:     MDF
Category:     MDF Grill Boards
```

Main actions:
1. **Preview in My Room**: opens `/visualizer?product=UA-067`. The visualizer selects a compatible surface (front wall by default) and applies the design.
2. **Request Quotation**: opens `/enquiry` with the product pre-filled.

---

## 7. Customer Enquiry System

### 7.1 Form Fields

| Field | Required | Validation |
|---|---|---|
| Customer Name | Yes | 2 to 80 characters |
| Phone Number | No | Valid phone number if entered. Optional because WhatsApp already shows the sender's number; useful if the customer wants a call on a different number |
| Email Address | No | Valid email if entered |
| City / Location | Recommended | Free text |
| Selected Room | Auto-filled | From visualizer |
| Selected Wall Designs | Auto-filled | Surface and product code pairs |
| Selected Ceiling Design | Auto-filled | Product code |
| Selected Product Codes | Auto-filled, editable | List |
| Approximate Dimensions | No | Width × height per surface, unit selector (ft / m) |
| Additional Requirements | No | Up to 500 characters (keeps the WhatsApp message short) |
| Room Preview Image | Shared where the device allows it | JPEG captured from the 3D canvas (see 7.3) |

Validation uses Zod schemas, which can be reused by a future API.

### 7.2 Delivery of Enquiries: WhatsApp (decided)

**Decision:** enquiries are sent through WhatsApp. No backend is needed for the MVP.

The enquiry code is written against an `EnquiryService` interface. The MVP implementation is `WhatsAppEnquiryService`. Email or an API can be added later without changing the form or the visualizer.

```ts
// features/enquiries/services/enquiryService.ts
export interface EnquiryService {
  submit(enquiry: Enquiry, preview?: Blob): Promise<EnquiryResult>;
}
```

**How it works**

1. The customer fills in the form (pre-filled from the visualizer or product page). Zod validates it.
2. `buildWhatsAppMessage(enquiry)` creates a plain-text message (a pure function, unit-tested).
3. The site opens `https://wa.me/<number>?text=<URL-encoded message>`.
   - On phones this opens the WhatsApp app with the business chat and the message ready to send.
   - On desktop it opens WhatsApp Desktop or WhatsApp Web.
4. The customer presses Send in WhatsApp.

**Business number configuration**

- Stored in `.env` as `VITE_WHATSAPP_NUMBER`, in international format, digits only (country code + number, no `+`, spaces or leading zero). Example format: `91XXXXXXXXXX`.
- This number is public (it appears in the link), so it is configuration, not a secret.

**Message template**

```
Hello, I would like a quotation.

Name: <name>
Phone: <phone, if given>
Email: <email, if given>
City: <city>

Room: Living Room
Front Wall: UA 067 - MDF Grill Board
Left Wall: <code> - <name>
Ceiling: <code> - <name>

Approx. dimensions:
Front Wall: 12 x 9 ft
Ceiling: 15 x 12 ft

Requirements: <text>

View my design: https://<site>/visualizer?room=living&front-wall=UA-067&ceiling=...
```

- Surfaces without a design are left out.
- The **"View my design" link** opens the exact customized room in the visualizer, so the business sees the full design in 3D even when no image is attached.
- The message is kept compact (target under about 1,500 characters) so the link works reliably in all browsers and apps.

### 7.3 Room Preview Image with WhatsApp

A `wa.me` link can only carry text, not images. The image is handled like this:

| Device | Behaviour |
|---|---|
| Phones that support sharing files (Web Share API with files: most Android browsers, iOS Safari 15+) | A **"Share image on WhatsApp"** button opens the phone's share sheet with the preview image and the message text. The customer picks WhatsApp and the business chat. Checked with `navigator.canShare({ files })` |
| Desktop and unsupported browsers | The text message opens through `wa.me`. A **"Download preview image"** button saves the JPEG, with a short hint to attach it in the chat |
| Any device | The "View my design" link in the message always works as a fallback |

### 7.4 Other WhatsApp Entry Points

- **Floating WhatsApp button** on every page (bottom-right on desktop, above the bottom bar on mobile): opens a general "Hello, I'm interested in your designs" message.
- **Product detail page**: "Enquire on WhatsApp" with the product name and code pre-filled, next to "Request Quotation".
- **Visualizer final preview**: "Request quotation" opens the enquiry form pre-filled with the whole room.

### 7.5 Limits of the WhatsApp Approach

- Enquiries are not stored by the website. The business keeps them in WhatsApp. Using the **WhatsApp Business app** is recommended, so labels (New, Quoted, Closed) and quick replies can be used.
- The website cannot confirm that the customer actually pressed Send. The site shows a "Your message is ready in WhatsApp" screen with a retry link.
- If enquiry tracking or reports are needed later, a backend or email copy can be added through the same `EnquiryService` interface.

No payments or checkout in the initial version.

---

## 8. Save and Share Design

| Function | MVP implementation |
|---|---|
| Save configuration | Stored in the browser (IndexedDB for designs with thumbnails, `localStorage` for the current session) |
| Preview image | Captured from the WebGL canvas, stored as a small JPEG thumbnail |
| My Saved Designs | List with thumbnail, room, date, Open and Delete actions |
| Share | A link that encodes the configuration in the URL, e.g. `/visualizer?room=living&front-wall=UA-067&ceiling=UA-112&s.front-wall=1.2`. Uses the Web Share API on mobile and Copy Link on desktop |
| Restore | Opening a saved design or a shared link rebuilds the room exactly |

Customer accounts and cloud saving are out of scope until approved.

---

## 9. UI/UX Design Requirements

### 9.1 Visual Direction

- Premium, elegant, minimal, modern.
- Luxury interior aesthetic with large photography and generous spacing.
- Clean typography, smooth but restrained transitions, professional product cards.

Avoid generic templates, crowded sections, heavy gradients, unnecessary animation and small product images.

### 9.2 Design Tokens (Tailwind CSS v4, defined with `@theme` in CSS)

| Token group | Proposal |
|---|---|
| Colours | Warm neutrals: ivory background, stone and sand surfaces, charcoal text, one accent (brass/bronze) for CTAs and highlights. Selection highlight colour distinct from the accent |
| Typography | Display serif for headings (e.g. Cormorant Garamond or Playfair Display), clean sans for body and UI (e.g. Inter or Manrope). Self-hosted via `@fontsource` |
| Spacing | 4 px base scale. Section padding 96–128 px desktop, 56–72 px mobile |
| Radius | Small (4–8 px). Avoid bubbly shapes |
| Shadows | Soft, low-contrast, used sparingly |
| Motion | 150–300 ms ease-out. Respect `prefers-reduced-motion` |
| Breakpoints | Tailwind defaults: `sm` 640, `md` 768, `lg` 1024, `xl` 1280, `2xl` 1536 |

Final colours and fonts follow the business logo and brand, once supplied.

### 9.3 Visualizer Layout

**Desktop (≥ 1024 px)**

```
┌───────────────────────────────────────────────┬──────────────────┐
│                                               │  SIDE PANEL      │
│            3D ROOM CANVAS                     │  Room selector   │
│   (selected surface highlighted)              │  Surface list    │
│                                               │  Applied design  │
│   [zoom +/-] [reset view] [fullscreen]        │  Material info   │
│                                               │  Scale / rotate  │
│                                               │  Replace/Remove  │
│                                               │  Save | Share    │
│                                               │  [Request Quote] │
├───────────────────────────────────────────────┴──────────────────┤
│  BOTTOM PANEL: [category chips]                                  │
│  ◀ [card] [card] [card] [card] [card] [card] [card] [card] ▶     │
└──────────────────────────────────────────────────────────────────┘
```

**Mobile (< 768 px)**

```
┌──────────────────────────┐
│ Surface tabs (scroll)    │
├──────────────────────────┤
│                          │
│     3D ROOM CANVAS       │
│     (~55% height)        │
│                          │
├──────────────────────────┤
│ Category chips           │
│ ◀ [card] [card] [card] ▶ │  swipe
├──────────────────────────┤
│ [Details] [Save] [Quote] │  bottom bar; Details opens a drawer
└──────────────────────────┘
```

Touch rules:
- One-finger drag rotates the room, pinch zooms. Page scrolling is disabled while touching the canvas (`touch-action: none` on the canvas only).
- Touch targets at least 44 × 44 px.

### 9.4 Accessibility

- All controls reachable by keyboard. Surfaces can be selected from the surface list, not only by clicking the 3D canvas.
- Visible focus states, WCAG AA colour contrast, alt text on product images.
- Screen-reader announcement when a design is applied ("Front Wall: MDF Grill Board UA 067 applied").

---

## 10. Technology Stack

Versions below are the latest on the npm registry at the time of writing. Exact versions are pinned in `package.json` during Step 1 setup, after confirming the 3D libraries support the chosen React version.

| Area | Library | Latest at writing |
|---|---|---|
| Build tool | Vite (`npm create vite@latest`, `react-ts` template) | 8.x |
| Language | TypeScript (strict mode) | 7.x (fall back to 5.x if tooling such as ESLint plugins is not yet compatible) |
| UI | React | 19.x (`@react-three/fiber` 9.x supports React `>=19 <19.4`, so keep React within that range) |
| Styling | Tailwind CSS with `@tailwindcss/vite` plugin | 4.x |
| Routing | React Router (`react-router`) | 8.x |
| State | Zustand (with `persist` middleware) | 5.x |
| 3D engine | Three.js | r187 |
| 3D React bindings | `@react-three/fiber` | 9.x |
| 3D helpers | `@react-three/drei` (CameraControls, useTexture, useGLTF, Environment, ContactShadows) | 10.x |
| Slider | Embla Carousel (`embla-carousel-react`) | 8.x |
| Drag and drop | Pointer events + R3F raycasting (optionally `@dnd-kit/core` for the drag layer) | 6.x |
| Animation | Motion (formerly Framer Motion, package `motion`) | latest |
| Forms | React Hook Form + Zod + `@hookform/resolvers` | 7.x / 4.x |
| Saved designs | IndexedDB via `idb-keyval` | latest |
| Unit tests | Vitest + React Testing Library | latest |
| End-to-end tests | Playwright | latest |
| Linting/format | ESLint + Prettier | latest |

Runtime: Node.js 20.19+ or 22.12+ (Node 24 available on the development machine).

### Backend (later phase)

Not part of the MVP. The frontend reads data through a `services/` layer (`catalogueService`, `enquiryService`, `designStorageService`). Today these read local JSON and browser storage. Later they can call an API without changes to pages or components.

---

## 11. Project Architecture

Feature-based folders. 3D visualizer code is kept separate from catalogue code. The visualizer only knows product IDs and texture descriptors; it never imports catalogue pages or components.

```
carving-website/
├─ public/
│  ├─ models/              # GLB room models (Draco/Meshopt compressed)
│  ├─ textures/            # design textures, by product code
│  │  └─ UA-067/
│  │     ├─ color.webp
│  │     ├─ alpha.webp     # grill cut-outs (optional)
│  │     └─ normal.webp    # relief for 3D/wave/sandstone (optional)
│  ├─ images/products/     # thumbnails and gallery images
│  └─ hdri/                # small local environment map
├─ src/
│  ├─ app/                 # App.tsx, providers, router setup
│  ├─ assets/              # logos, icons, static UI images
│  ├─ components/
│  │  ├─ common/           # Button, Badge, Modal, Drawer, Spinner, Image
│  │  ├─ layout/           # Header, Footer, MobileNav, PageLayout
│  │  └─ product/          # ProductCard, ProductGrid, CategoryTile, Gallery
│  ├─ features/
│  │  ├─ home/             # home page sections
│  │  ├─ products/         # listing, filters, detail
│  │  ├─ categories/
│  │  ├─ visualizer/
│  │  │  ├─ canvas/        # RoomCanvas, RoomScene, SurfaceMesh, Lighting, CameraRig
│  │  │  ├─ rooms/         # room definitions (living-room.ts, ...)
│  │  │  ├─ materials/     # texture loading, repeat calculation, material factory
│  │  │  ├─ ui/            # DesignSlider, DesignCard, SidePanel, SurfaceList, Toolbar
│  │  │  ├─ dnd/           # drag layer, drop-to-surface raycasting
│  │  │  ├─ capture/       # canvas screenshot
│  │  │  └─ share/         # URL encode/decode of configurations
│  │  └─ enquiries/        # EnquiryForm, schema, summary
│  ├─ pages/               # Home, Products, Category, ProductDetails,
│  │                       # Visualizer, Enquiry, About, Contact, NotFound
│  ├─ routes/              # route table, lazy loading
│  ├─ store/               # visualizerStore.ts, savedDesignsStore.ts
│  ├─ data/                # categories.json, products.json
│  ├─ hooks/
│  ├─ services/            # catalogueService, enquiryService, designStorageService
│  ├─ types/               # shared TypeScript types
│  ├─ utils/
│  └─ styles/              # index.css with Tailwind @theme tokens
├─ tests/e2e/              # Playwright tests
├─ scripts/                # asset pipeline scripts (image resize, texture prep)
└─ docs/                   # this document and later decisions
```

The visualizer page is loaded with `React.lazy`, so Three.js is not downloaded on the home or product pages.

---

## 12. Data Model (TypeScript Types)

```ts
// types/catalogue.ts
export type SurfaceType = 'wall' | 'ceiling';

export interface Category {
  id: string;              // 'mdf-grill-boards'
  name: string;            // 'MDF Grill Boards'
  slug: string;
  description: string | null;
  coverImage: string;
  subTypes: string[];      // ['Floral', 'Geometric', ...]
  order: number;
}

export interface Product {
  id: string;              // 'UA-067' (URL-safe form of the code)
  code: string;            // 'UA 067' (as printed in the catalogue)
  name: string;
  categoryId: string;
  subType: string | null;
  description: string | null;
  material: string | null;
  sizes: string[] | null;          // only from catalogue
  thickness: string[] | null;      // only from catalogue
  customizable: boolean | null;    // null = not stated in catalogue
  images: ProductImage[];
  design: DesignTexture | null;    // null = not available in visualizer
  surfaces: SurfaceType[];         // where it can be applied in the visualizer
  featured: boolean;
  popularOn: SurfaceType[];        // home page "popular" sections
  verified: boolean;               // business has confirmed the data
  source: { catalogue: string; page: number };
}

export interface ProductImage {
  src: string;
  thumb: string;
  alt: string;
  width: number;
  height: number;
}

export interface DesignTexture {
  color: string;           // texture URL
  alpha?: string;          // cut-out mask for grill designs
  normal?: string;         // relief for 3D / wave / sandstone
  roughness?: number;      // 0..1 material look
  metalness?: number;
  // Visual tile size used ONLY for the preview, in metres.
  // Taken from catalogue panel size when known; otherwise a default and
  // labelled in the UI as "preview scale, not actual size".
  tileSize: { width: number; height: number };
  tileSizeSource: 'catalogue' | 'preview-default';
  mode: 'tile' | 'panel';  // repeat across surface, or one centred panel
}
```

```ts
// types/visualizer.ts
export type RoomId = 'living-room' | 'bedroom' | 'dining-room' | 'office';
export type SurfaceId = 'front-wall' | 'left-wall' | 'right-wall' | 'back-wall' | 'ceiling';

export interface SurfaceDefinition {
  id: SurfaceId;
  label: string;
  type: SurfaceType;
  size: { width: number; height: number };   // metres, used for texture repeat
  meshName: string;                          // node name in the GLB
  cameraView: { position: [number, number, number]; target: [number, number, number] };
  baseColor: string;                         // painted finish when empty
}

export interface RoomDefinition {
  id: RoomId;
  name: string;
  model: string | null;                      // GLB path, null = procedural shell
  dimensions: { width: number; depth: number; height: number };
  surfaces: SurfaceDefinition[];
  defaultCamera: { position: [number, number, number]; target: [number, number, number] };
}

export interface AppliedDesign {
  productId: string;
  scale: number;           // 1 = tileSize as defined
  rotation: 0 | 90;
  offset: { x: number; y: number };
}

export interface DesignConfiguration {
  version: 1;
  roomId: RoomId;
  surfaces: Partial<Record<SurfaceId, AppliedDesign>>;
}

export interface SavedDesign {
  id: string;
  name: string;
  createdAt: string;
  config: DesignConfiguration;
  thumbnail: Blob;         // small JPEG
}
```

---

## 13. Visualizer Technical Design

### 13.1 Required 3D Assets

| Asset | MVP | Notes |
|---|---|---|
| Living room shell (walls, ceiling, floor, skirting, window/door openings) | Yes | Each selectable surface is a separate mesh with a fixed name |
| Furniture set (sofa, coffee table, rug, lamp, plant, TV unit) | Yes | Separate GLB, not selectable, Draco/Meshopt compressed, baked lighting |
| Floor material (wood or tile texture) | Yes | Free PBR texture (e.g. Poly Haven, CC0) |
| Environment map | Yes | Small local HDR (1k), not a CDN preset, so it works offline and loads fast |
| Bedroom, dining, office rooms | Release 2 | Same naming convention |
| Design textures per product | Yes | Made from the PDF catalogue (Section 14) |

**Room model approach**

- **Step 1 (prototype):** the room shell is built in code with plane geometries of known size (e.g. 5 m wide × 4.5 m deep × 3 m high). This gives exact UVs, works immediately and proves the full interaction. Furniture can be a free CC0 GLB.
- **Step 3 onward:** the shell can be replaced with a GLB modelled in Blender, using this convention:
  - Mesh names: `surface_front-wall`, `surface_left-wall`, `surface_right-wall`, `surface_back-wall`, `surface_ceiling`.
  - UVs in metres: 1 UV unit = 1 metre on the surface, origin at the bottom-left corner as seen from inside the room.
  - Window and door openings are cut into the wall mesh, so textures do not cover them.
- Either way, the visualizer uses real geometry and texture mapping, never a static background image.

### 13.2 Texture Mapping

1. Each product has a `DesignTexture` with a tile size in metres.
2. For a surface of width `W` and height `H`, and a design with tile size `w × h` and scale `s`:
   ```
   repeat.x = W / (w * s)
   repeat.y = H / (h * s)
   ```
   With metre-based UVs (GLB), the same formula becomes `repeat = 1 / (tileSize * s)`.
3. Textures use `RepeatWrapping`, `SRGBColorSpace` for colour maps, mipmaps and maximum available anisotropy (capped at 8).
4. The same image is loaded once (drei `useTexture` caches by URL). Each surface gets its own `texture.clone()` so it can have its own `repeat`, `offset` and `rotation` without affecting other surfaces. Clones share the GPU image source, so memory is not duplicated.
5. Material per surface: `MeshStandardMaterial`.
   - **MDF 3D boards, wave boards, sandstone:** colour map plus optional normal map for relief, rough finish.
   - **Grill boards (MDF and acrylic):** colour map plus alpha map with `alphaTest`, placed on a mesh slightly in front of the painted wall (about 1–2 cm), so the wall colour or a backlight colour shows through the cut-outs. This looks like an installed grill rather than a flat print.
   - **Panel mode:** for designs that are a single artwork (e.g. a large sandstone relief), the texture is placed once, centred, with the correct aspect ratio, and the rest of the wall stays painted.
6. Pattern rotation (0°/90°) uses `texture.rotation` with `center = (0.5, 0.5)`.
7. Removing a design restores the surface's `baseColor` material.

### 13.3 Surface Selection and Highlighting

- Each surface mesh has R3F pointer events (`onPointerOver`, `onPointerOut`, `onClick`).
- A click that follows a drag (camera rotation) is ignored by comparing pointer-down and pointer-up positions (threshold about 5 px).
- Hover: cursor changes to pointer, faint tint.
- Selected: a transparent overlay plane in the accent highlight colour with a pulsing edge outline (drei `Edges` or a simple line loop). No post-processing outline pass, to keep mobile performance.
- The overlay is hidden during screenshot capture.

### 13.4 Camera

- drei `CameraControls` with limits: camera stays inside the room, limited polar angle (no looking through the floor), min/max distance.
- Each surface defines a `cameraView`. Selecting a surface animates the camera to it (about 600 ms).
- Buttons: zoom in, zoom out, reset view, full screen.

### 13.5 State Management (Zustand)

The visualizer state lives in one store. Catalogue data is not stored there; components look up product details by `productId` through `catalogueService`.

```ts
interface VisualizerState {
  roomId: RoomId;
  selectedSurfaceId: SurfaceId | null;
  hoveredSurfaceId: SurfaceId | null;
  surfaces: Partial<Record<SurfaceId, AppliedDesign>>;
  past: DesignConfiguration[];    // undo stack (max 50)
  future: DesignConfiguration[];  // redo stack

  setRoom(roomId: RoomId): void;
  selectSurface(id: SurfaceId | null): void;
  hoverSurface(id: SurfaceId | null): void;
  applyDesign(surfaceId: SurfaceId, productId: string): void; // apply or replace
  removeDesign(surfaceId: SurfaceId): void;
  setScale(surfaceId: SurfaceId, scale: number): void;
  setRotation(surfaceId: SurfaceId, rotation: 0 | 90): void;
  resetAll(): void;
  loadConfiguration(config: DesignConfiguration): void;
  undo(): void;
  redo(): void;
}
```

Rules:
- Every action that changes one surface creates a new `surfaces` object that copies all other surfaces unchanged. This is what guarantees surface independence, and it is covered by unit tests.
- Each `SurfaceMesh` subscribes only to its own entry (`useVisualizerStore(s => s.surfaces[id])`), so changing the ceiling does not re-render the walls.
- `persist` middleware saves `roomId` and `surfaces` to `localStorage`, so a page refresh keeps the current design.
- `applyDesign` checks the product's `surfaces` list and refuses incompatible combinations (e.g. a wall-only design on the ceiling), showing a short message.

### 13.6 Design Slider

- Embla Carousel with `dragFree` scrolling, arrow buttons and wheel support.
- Embla's `clickAllowed()` check ensures a swipe does not trigger "apply".
- Cards use thumbnails (≈ 320 px WebP), lazy-loaded. Hovering or focusing a card preloads its full texture.
- Large lists (hundreds of designs) stay smooth because thumbnails are small and off-screen images load lazily. If needed, virtualize the slider later.

### 13.7 Drag and Drop onto Surfaces

HTML5 drag-and-drop does not work on touch screens, so the implementation uses pointer events:

1. Long-press (touch, ~250 ms) or press-and-move (mouse) on a card starts a drag. A floating thumbnail follows the pointer.
2. While moving over the canvas, the pointer position is converted to normalized device coordinates and raycast against the surface meshes (through R3F's `raycaster` and `camera` from `useThree`). The surface under the pointer gets the hover highlight.
3. On release over a surface, `applyDesign(surfaceId, productId)` runs and the surface becomes selected.
4. Release outside the canvas cancels the drag.

### 13.8 Screenshot Capture

- On "Save", "Download" or "Request quotation": hide the selection overlay, render one frame, call `canvas.toBlob('image/jpeg', 0.85)` in the same frame, then restore the overlay.
- This avoids `preserveDrawingBuffer: true`, which costs performance on every frame.
- Full image for download/enquiry (canvas size), small thumbnail (~480 px wide) for saved designs.

### 13.9 Share Links

- `DesignConfiguration` is serialized to short URL parameters: `room`, one parameter per surface with the product ID, and optional `s.<surface>` (scale) and `r.<surface>` (rotation).
- On load, the visualizer validates parameters with Zod. Unknown products or surfaces are ignored with a notice, never a crash.

### 13.10 WebGL Fallback

If WebGL is not available, the visualizer page shows a message, the product images and a link to the enquiry form.

---

## 14. Catalogue PDF to Website Asset Pipeline

The PDF catalogue has not yet been added to the project. When it is, place it at `docs/catalogue/` and follow this process.

1. **Extract images** from the PDF at full resolution (Poppler `pdfimages -all`, or `pdfjs-dist` in a Node script). If images are embedded at low resolution, request the original photos or design files (DXF/CDR/AI files used for CNC cutting are ideal and produce perfect textures).
2. **Extract text**: product codes, names, materials and any listed sizes, page by page.
3. **Build `products.json`** with one record per design. Unknown fields stay `null`. Each record keeps its source page number for checking.
4. **Business review**: the owner checks names, codes and specifications, confirms which surfaces each design suits, and sets `verified: true`.
5. **Produce image variants** with a script (`sharp`):
   - Thumbnail: 320–400 px WebP.
   - Detail/gallery: 1600 px WebP.
6. **Produce textures**:
   - Crop to a single repeat unit or a single panel.
   - Make seamless where the pattern repeats (offset-and-heal, or redraw from the CNC vector file).
   - Size to a power of two: 1024 × 1024 (mobile) and 2048 × 2048 (desktop, optional).
   - Grill designs: create an alpha mask (white = material, black = cut-out). From vector files this is exact; from photos it needs manual cleanup.
   - 3D/wave/sandstone designs: optionally generate a normal map from a height (greyscale) image.
7. **Compression (Release 2)**: convert textures to KTX2 (Basis Universal) for lower GPU memory and faster loading.

Asset preparation is the largest manual task in the project. The prototype (Step 1) uses 6–10 sample designs so development does not wait for the full catalogue.

---

## 15. Performance Considerations

| Area | Target / technique |
|---|---|
| Frame rate | 60 fps desktop, 30+ fps mid-range phones |
| Rendering | `frameloop="demand"`: the scene renders only when something changes (camera, design, highlight). Saves battery on mobile |
| Pixel ratio | `dpr={[1, 2]}`, lowered automatically by drei `PerformanceMonitor` on slow devices |
| Lighting | Baked lightmaps on furniture, one shadow-casting light at most, `ContactShadows` baked once (`frames={1}`) |
| Models | Draco/Meshopt compressed GLB, room + furniture under ~5 MB total |
| Textures | 1024 px on mobile, 2048 px on desktop, WebP now and KTX2 later, cached and reused, disposed when no longer used |
| Code splitting | Visualizer and Three.js loaded only on `/visualizer` (target: home page JS under ~200 KB gzipped) |
| Images | Responsive `srcset`, lazy loading, explicit width/height to avoid layout shift |
| Loading | Room appears with a progress indicator; first design textures preloaded; neighbour textures preloaded on hover/focus |
| Lighthouse | Home and product pages ≥ 90 performance and accessibility on mobile |

---

## 16. Mandatory Development Execution Order

Do not build the whole website at once. Follow this sequence. Do not start the next step until the current step is working and tested.

### Step 1: 3D Visualizer Prototype (first priority)

Tasks:
- Set up Vite + React + TypeScript + Tailwind CSS v4 with base design tokens.
- Build one living room with real 3D geometry: floor, front, left, right and back walls, ceiling, basic furniture and lighting.
- Make front, left, right and back walls and the ceiling individually selectable, with hover and selected highlights.
- Build the Zustand visualizer store (Section 13.5).
- Build the horizontal design slider with 6–10 sample designs from the catalogue.
- Apply the selected design to the selected surface with correct texture repeat.
- Camera controls and move-to-surface on selection.
- Remove design and reset room.

Completion criteria:
- [ ] A customer can select any wall or the ceiling, in the canvas or the surface list.
- [ ] The selected surface is clearly highlighted and named in the UI.
- [ ] The slider scrolls with mouse, trackpad and touch.
- [ ] Selecting a design applies it to the selected surface immediately.
- [ ] Different designs on different surfaces display together.
- [ ] Changing or removing one surface's design leaves all others unchanged (unit test + manual check).
- [ ] Pattern proportions look correct on walls of different sizes.
- [ ] Works on a desktop browser and on one real phone.

### Step 2: Website Foundation

Tasks:
- Header with navigation, mobile menu, footer.
- Home page with all sections from Section 3.2.
- Category pages, product listing with filters, product detail pages.
- `products.json` and `categories.json` from the PDF catalogue (Section 14), loaded through `catalogueService`.
- About, Contact and 404 pages.

Completion criteria:
- [ ] All pages are responsive at 360, 768, 1024 and 1440 px widths.
- [ ] Every product shown comes from the catalogue data, with no invented specifications or prices.
- [ ] Navigation works on desktop and mobile, including direct links to any product URL.

### Step 3: Visualizer Integration

Tasks:
- Visualizer slider reads designs from `catalogueService` with category filters and surface-type filtering.
- "Preview in My Room" on product pages opens the visualizer with that design applied.
- Drag-and-drop from slider to surfaces (Section 13.7).
- Side panel: applied design details, material, scale and rotation controls, replace and remove actions.
- Undo/redo, persistence across page refresh.
- Final preview mode: full screen, rotate/zoom, summary of selected products.
- Optional: replace procedural room shell with a GLB model.

Completion criteria:
- [ ] Opening a product in the visualizer applies it to a compatible surface.
- [ ] Replace, remove, scale and rotate work per surface without affecting other surfaces.
- [ ] Drag-and-drop works with mouse and touch.
- [ ] Refreshing the page keeps the current design.

### Step 4: Customer Enquiry, Save and Share

Tasks:
- Enquiry form with React Hook Form + Zod (Section 7).
- Auto-fill room, surfaces and product codes from the visualizer.
- WhatsApp enquiry: message builder, `wa.me` link, "View my design" share link in the message (Section 7.2).
- Capture the room preview image (Section 13.8). Share it through the Web Share API on supported phones, otherwise offer a download (Section 7.3).
- Floating WhatsApp button and "Enquire on WhatsApp" on product pages (Section 7.4).
- Save designs to the browser, "My Saved Designs" list, restore and delete.
- Share link generation and loading (Section 13.9).

Completion criteria:
- [ ] The WhatsApp message contains customer details, room, every designed surface with product code and name, and a working "View my design" link.
- [ ] The link opens the business chat in the WhatsApp app on Android and iPhone, and in WhatsApp Web/Desktop on a computer.
- [ ] On a supported phone, the preview image can be shared to WhatsApp. On other devices it can be downloaded.
- [ ] Invalid input shows clear field-level errors.
- [ ] A saved design and a shared link both restore the exact room.

### Step 5: Testing and Optimization

Tasks:
- Run the full testing plan (Section 17).
- Apply the performance targets (Section 15).
- Fix responsive and browser issues.
- Verify the complete customer journey: Home → Explore → Product → Preview in My Room → customize several surfaces → Final preview → Save → Request quotation.

Completion criteria:
- [ ] All automated tests pass.
- [ ] Performance targets met on a mid-range Android phone and an iPhone.
- [ ] Works on the latest Chrome, Edge, Firefox and Safari (desktop and iOS).

---

## 17. Testing Strategy

| Level | Tool | What is tested |
|---|---|---|
| Unit | Vitest | Visualizer store actions (surface independence, reset, undo/redo, compatibility checks), texture repeat calculation, share-link encode/decode, Zod schemas, catalogue service, WhatsApp message builder (content, empty surfaces left out, URL encoding, length limit) |
| Component | Vitest + React Testing Library | Design slider (click vs drag), side panel actions, enquiry form validation, product cards |
| End-to-end | Playwright (desktop Chrome, mobile Safari/Chrome emulation) | Full customer journey, preview-in-room from product page, share link restore, enquiry form producing the correct `wa.me` URL. The store is exposed in development builds so tests can assert the applied designs, and screenshots check the canvas visually |
| Manual | Real devices | Touch gestures, pinch zoom, drag-and-drop on phones and tablets, rendering quality |
| Audits | Lighthouse, axe | Performance, accessibility, SEO |

Example of the key unit test:

```ts
it('changing one surface does not affect other surfaces', () => {
  const s = useVisualizerStore.getState();
  s.applyDesign('front-wall', 'UA-067');
  s.applyDesign('ceiling', 'UA-112');
  s.applyDesign('front-wall', 'UA-090');
  s.removeDesign('left-wall');

  const { surfaces } = useVisualizerStore.getState();
  expect(surfaces['front-wall']?.productId).toBe('UA-090');
  expect(surfaces['ceiling']?.productId).toBe('UA-112');
});
```

---

## 18. Functional Rules (Must Always Hold)

1. Customer-facing website, not an admin dashboard.
2. No login required to explore products or use the visualizer.
3. The 3D visualizer is the main feature and is built first.
4. Wall and ceiling customizations work independently.
5. Changing one surface never affects any other surface.
6. Design selection is intuitive: tap/click to apply, drag-and-drop as an extra.
7. The design slider works with mouse and touch.
8. The whole website is responsive.
9. The visualizer uses real room geometry and texture mapping, not a static background image.
10. Product information comes only from the supplied catalogue or verified business information.
11. No fake prices or technical specifications.
12. The code stays modular: visualizer, catalogue, enquiry and storage are separate features behind clear interfaces.

---

## 19. MVP Scope and Future Releases

### MVP (first release)

- Complete responsive home page.
- Category browsing, product listing and product detail pages.
- One realistic 3D living room.
- Individually selectable walls and ceiling.
- Horizontal design slider.
- Apply, replace and remove designs; reset customization.
- Live room preview.
- Basic quotation enquiry form.

Included if time allows (low cost, high value): drag-and-drop, browser saving, share links, preview image in enquiry, undo/redo.

### Release 2 and later

- Bedroom, dining room and office rooms.
- Custom room dimensions entered by the customer.
- Different designs on parts of a wall (e.g. TV unit wall section, ceiling border vs centre panel).
- Backlit grill lighting effects.
- KTX2 texture compression.
- Backend API for products and enquiries, with an admin panel for the business.
- Customer accounts and cloud-saved designs.
- Upload a photo of the customer's own room (AR / photo overlay).
- Multiple languages.

---

## 20. Open Questions for the Business Owner

These need answers before or during development. Placeholders are used until they are answered.

| # | Question | Needed by |
|---|---|---|
| 1 | Please add the PDF catalogue to the project (`docs/catalogue/`). Are original high-resolution photos or CNC design files (DXF/CDR/AI) available? | Step 1 (samples), Step 2 (full) |
| 2 | Business name, logo, brand colours, address, phone, WhatsApp number, email, working hours | Step 2 |
| 3 | Which products can be used on walls, which on ceilings, and which on both? | Step 1 (samples), Step 3 (all) |
| 4 | Standard panel sizes and thicknesses per product, where they can be published | Step 2 |
| 5 | ~~How should enquiries reach you?~~ **Decided: WhatsApp** (Section 7.2) | Done |
| 6 | The business WhatsApp number with country code (for `VITE_WHATSAPP_NUMBER`). Is it a WhatsApp Business account? | Step 4 (a placeholder is used until then) |
| 7 | Hosting and domain (e.g. Vercel, Netlify, own hosting) | Step 5 |
| 8 | Any installation photos of completed projects for the home page and gallery? | Step 2 |
| 9 | Languages required besides English? | Release 2 |
| 10 | Which designs should be featured and "popular" on the home page? | Step 2 |

---

## 21. Instructions for the Development AI

Before writing code:

1. Analyze the project structure. (At the time of writing, the workspace is empty, so the project starts from a new Vite scaffold.)
2. Understand existing components and dependencies.
3. Confirm the development plan in Section 16.
4. Confirm the required 3D assets (Section 13.1).
5. Follow the texture mapping design (Section 13.2).
6. Follow the visualizer state design (Section 13.5).
7. Keep to the performance targets (Section 15).

While developing:

- Build one step at a time and meet its completion criteria before moving on.
- Prioritize the visualizer over decorative website animation.
- Use reusable components, strict TypeScript types, the architecture in Section 11 and consistent Tailwind design tokens.
- Never add product data that is not in the catalogue. Leave unknown fields empty.
- Record important technical decisions in `docs/decisions/` as short notes (what was decided and why).

The final result should feel like a professional interior design platform where customers try decorative wall and ceiling designs before placing an enquiry.

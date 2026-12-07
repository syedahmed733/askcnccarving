# Theme (UI/UX)

Every colour, font, corner radius, shadow and transition of the website is set
in this folder. Change a value here and the whole site follows. Components never
use fixed colours such as `#1f1c19` or `bg-white`; they use the token classes
listed below.

| File | Controls | Classes it creates |
|---|---|---|
| `tokens/colors/primary.css` | Main action colour (main buttons, active chip) | `bg-primary`, `text-on-primary` |
| `tokens/colors/secondary.css` | Brand accent (brass), category labels | `text-secondary`, `bg-secondary`, `text-on-secondary` |
| `tokens/colors/highlight.css` | Selection and focus colour, also the outline on walls in the 3D room | `bg-highlight`, `ring-highlight`, `outline-highlight`, `text-on-highlight` |
| `tokens/colors/text.css` | Text colours | `text-foreground`, `text-foreground-muted`, `text-foreground-subtle` |
| `tokens/colors/background.css` | Page, panels, soft fills, dialog backdrop | `bg-background`, `bg-surface`, `bg-surface-muted`, `bg-surface-strong`, `bg-neutral`, `bg-overlay` |
| `tokens/colors/border.css` | Lines and outlines | `border-line`, `ring-line`, `divide-line`, `border-line-strong` |
| `tokens/colors/status.css` | Meaningful colours (destructive actions) | `text-danger`, `border-danger-line` |
| `tokens/typography.css` | Fonts and small text sizes | `font-sans`, `font-display`, `text-label`, `text-caption` |
| `tokens/radius.css` | Corner rounding | `rounded-sm` … `rounded-2xl` |
| `tokens/shadow.css` | Elevation | `shadow-sm`, `shadow-md`, `shadow-2xl` |
| `tokens/motion.css` | Transition speed and easing | every `transition` class |
| `base.css` | Page defaults (body colours, reduced motion) | |
| `scene.ts` | Interface colours inside the 3D canvas | |
| `index.css` | Loads all of the above. Imported once in `src/main.tsx` | |

## Examples

- New brand colour: edit `--color-secondary` in `tokens/colors/secondary.css`.
- Dark website: change the values in `background.css`, `text.css` and `border.css`
  (for example a dark `--color-background` with a light `--color-foreground`),
  then `primary.css` so buttons still stand out.
- Sharper corners: set the values in `radius.css` to `0`.
- Different heading font: install it with npm and update `typography.css`.

## Rules for new components

1. Use token classes only (`bg-surface`, `text-foreground-muted`, `border-line`).
   Do not use Tailwind palette colours (`bg-white`, `text-gray-500`, `bg-amber-500`)
   or hex values in class names.
2. Need a colour that does not exist yet? Add a token to the file it belongs to,
   with a comment saying where it is used, then use the new class.
3. Opacity variants are fine: `bg-overlay/40`, `bg-background/95`.

## Not part of the theme

The finishes, paint colours, furniture and lights inside the 3D room show how a
product could look in a real room. They are product preview content, so they
live in `features/visualizer/materials/` and `features/visualizer/canvas/`.

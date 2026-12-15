import { useState, type ReactNode } from 'react';
import { Icon } from '../../../components/common/Icon';
import { catalogueService } from '../../../services/catalogueService';
import { useVisualizerStore } from '../../../store/visualizerStore';
import type { SurfaceType } from '../../../types/catalogue';
import type { DesignLayout, FinishId, HexColor, PanelCount, PartitionWall, SurfaceId, WallPaint } from '../../../types/visualizer';
import { useDesignActions } from '../hooks/useDesignActions';
import {
  FINISHES,
  finishesFor,
  isFinishAllowed,
  isHexColor,
  paintColor,
  paintLabel,
  PAINTS,
  resolveFinish,
} from '../materials/finishes';
import { MAX_SCALE, MIN_SCALE } from '../materials/textureTransform';
import { cameraPosition, moveCamera } from '../canvas/cameraBridge';
import { WALNUT_URL } from '../canvas/designs/useDesignTextures';
import {
  getSurface,
  PARTITION_ALONG_LIMITS,
  PARTITION_LIMITS,
  PARTITION_WALLS,
  partitionCameraView,
  partitionFaceAt,
} from '../rooms/livingRoom';

function Field({ label, children, aside }: { label: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div>
      <div className="flex items-center justify-between text-sm">
        <span>{label}</span>
        {aside}
      </div>
      <div className="mt-2">{children}</div>
    </div>
  );
}

function Segmented<T extends string | number>({ value, options, onChange, label }: {
  value: T;
  options: { value: T; label: string }[];
  onChange(v: T): void;
  label: string;
}) {
  return (
    <div
      className="grid gap-1 rounded-md bg-surface-muted p-1"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      role="group"
      aria-label={label}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-sm px-2 py-1.5 text-label transition ${
            value === o.value ? 'bg-surface text-foreground shadow-sm' : 'text-foreground-muted hover:text-foreground'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Rainbow shown on the custom swatch until a colour has been picked. */
const PICKER_GRADIENT = 'conic-gradient(#e85d5d, #e8c35d, #8fe85d, #5de8c3, #5d8fe8, #c35de8, #e85d5d)';

interface CustomColor {
  /** Colour shown in the picker; the last custom colour, or a starting colour. */
  color: string;
  /** A custom colour is the current choice. */
  selected: boolean;
  /** A custom colour was picked before, so clicking the swatch can switch back to it. */
  saved: boolean;
  onPick(hex: HexColor): void;
}

function CustomSwatch({ color, selected, saved, onPick, label }: CustomColor & { label: string }) {
  return (
    <label
      title={label}
      className={`relative size-8 cursor-pointer rounded-full ring-offset-2 ring-offset-background transition focus-within:outline-2 focus-within:outline-highlight ${
        selected ? 'ring-2 ring-highlight' : 'ring-1 ring-line-strong hover:ring-foreground-subtle'
      }`}
      style={{ background: saved ? color : PICKER_GRADIENT }}
    >
      <input
        type="color"
        aria-label={label}
        value={color}
        // Opening the picker re-selects a colour picked earlier, even if it is closed unchanged.
        onClick={() => saved && !selected && onPick(color as HexColor)}
        onChange={(e) => onPick(e.target.value as HexColor)}
        className="absolute inset-0 size-full cursor-pointer rounded-full opacity-0"
      />
    </label>
  );
}

/**
 * Text field for typing a colour code such as `EDEEBE` or `#edeebe`.
 * The colour is applied as soon as six hex digits have been entered.
 */
function HexCodeField({ color, selected, onPick, label }: CustomColor & { label: string }) {
  // Remounted with a new key when the applied colour changes, so the text starts from it.
  const [text, setText] = useState(selected ? color.slice(1).toUpperCase() : '');
  const invalid = text.length > 0 && text.length < 6;
  return (
    <div
      className={`mt-3 flex w-36 items-center rounded-md border bg-surface px-2 text-sm focus-within:outline-2 focus-within:outline-highlight ${
        invalid ? 'border-danger-line' : 'border-line-strong'
      }`}
    >
      <span aria-hidden="true" className="text-foreground-subtle">#</span>
      <input
        type="text"
        aria-label={label}
        aria-invalid={invalid}
        placeholder="EDEEBE"
        value={text}
        spellCheck={false}
        autoComplete="off"
        onChange={(e) => {
          const next = e.target.value.replace(/[^0-9a-f]/gi, '').slice(0, 6).toUpperCase();
          setText(next);
          const hex = `#${next.toLowerCase()}`;
          if (isHexColor(hex)) onPick(hex);
        }}
        className="w-full min-w-0 bg-transparent px-1 py-1.5 font-mono tracking-wider uppercase outline-none placeholder:text-foreground-subtle"
      />
    </div>
  );
}

function Swatches({ items, value, onChange, label, custom }: {
  items: { id: string; label: string; color: string; image?: string }[];
  value: string;
  onChange(id: string): void;
  label: string;
  custom?: CustomColor;
}) {
  return (
    <div>
      <SwatchRow items={items} value={value} onChange={onChange} label={label} custom={custom} />
      {custom && (
        <HexCodeField
          key={custom.selected ? custom.color.toLowerCase() : 'none'}
          {...custom}
          label={`${label} hex code`}
        />
      )}
    </div>
  );
}

function SwatchRow({ items, value, onChange, label, custom }: {
  items: { id: string; label: string; color: string; image?: string }[];
  value: string;
  onChange(id: string): void;
  label: string;
  custom?: CustomColor;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          role="radio"
          aria-checked={value === it.id}
          aria-label={it.label}
          title={it.label}
          onClick={() => onChange(it.id)}
          className={`size-8 rounded-full bg-cover bg-center ring-offset-2 ring-offset-background transition ${
            value === it.id ? 'ring-2 ring-highlight' : 'ring-1 ring-line-strong hover:ring-foreground-subtle'
          }`}
          style={{ backgroundColor: it.color, backgroundImage: it.image ? `url(${it.image})` : undefined }}
        />
      ))}
      {custom && <CustomSwatch {...custom} label={`Custom ${label.toLowerCase()}`} />}
    </div>
  );
}

const PAINT_LABEL: Record<SurfaceType, string> = { wall: 'Wall colour', ceiling: 'Ceiling colour', partition: 'Panel colour' };

function PaintPicker({ surfaceId }: { surfaceId: SurfaceId }) {
  const surface = getSurface(surfaceId);
  const saved = useVisualizerStore((s) => s.paints[surfaceId]);
  const paint: WallPaint = saved && (isHexColor(saved) || PAINTS.some((p) => p.id === saved)) ? saved : surface.defaultPaint;
  const setPaint = useVisualizerStore((s) => s.setPaint);
  const isCustom = isHexColor(paint);
  return (
    <Field
      label={PAINT_LABEL[surface.type]}
      aside={<span className="text-xs text-foreground-subtle">{paintLabel(paint)}</span>}
    >
      <Swatches
        items={PAINTS}
        value={paint}
        onChange={(id) => setPaint(surfaceId, id as WallPaint)}
        label="Paint colour"
        custom={{
          color: isCustom ? paint : paintColor(paint),
          selected: isCustom,
          saved: isCustom,
          onPick: (hex) => setPaint(surfaceId, hex),
        }}
      />
    </Field>
  );
}

/** One partition dimension in centimetres. Applied while typing once in range; clamped on leaving the field. */
function CentimetreInput({ label, value, min, max, onChange }: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange(metres: number): void;
}) {
  const cm = Math.round(value * 100);
  const [text, setText] = useState(String(cm));
  const [focused, setFocused] = useState(false);
  // Show the stored size unless the customer is typing (e.g. after "Reset room").
  const shown = focused ? text : String(cm);
  const [lo, hi] = [Math.round(min * 100), Math.round(max * 100)];
  const n = Number(shown);
  const invalid = shown === '' || !Number.isFinite(n) || n < lo || n > hi;
  return (
    <label className="block text-xs text-foreground-subtle">
      {label}
      <span
        className={`mt-1 flex items-center rounded-md border bg-surface px-2 text-sm text-foreground focus-within:outline-2 focus-within:outline-highlight ${
          invalid ? 'border-danger-line' : 'border-line-strong'
        }`}
      >
        <input
          type="number"
          inputMode="numeric"
          min={lo}
          max={hi}
          step={5}
          value={shown}
          aria-invalid={invalid}
          onFocus={() => {
            setText(String(cm));
            setFocused(true);
          }}
          onChange={(e) => {
            setText(e.target.value);
            const v = Number(e.target.value);
            if (e.target.value !== '' && v >= lo && v <= hi) onChange(v / 100);
          }}
          onBlur={() => {
            setFocused(false);
            const v = Number(text);
            if (text !== '' && Number.isFinite(v)) onChange(Math.min(hi, Math.max(lo, v)) / 100);
          }}
          className="w-full min-w-0 bg-transparent py-1.5 tabular-nums outline-none"
        />
        <span aria-hidden="true" className="text-foreground-subtle">cm</span>
      </span>
    </label>
  );
}

const WALL_LABEL: Record<PartitionWall, string> = { right: 'Right', left: 'Left', front: 'Front', back: 'Back' };

/** Wall the partition is joined to, and a slider to move it along that wall. */
function PartitionPlaceField() {
  const mount = useVisualizerStore((s) => s.partitionMount);
  const setMount = useVisualizerStore((s) => s.setPartitionMount);
  const { min, max } = PARTITION_ALONG_LIMITS[mount.wall];
  const cm = Math.round(mount.along * 100);
  // Side walls are measured from the front wall; the front and back walls from the left wall.
  const from = mount.wall === 'left' || mount.wall === 'right' ? 'front wall' : 'left wall';
  return (
    <>
      <Field label="Joined to">
        <Segmented<PartitionWall>
          label="Wall the partition is joined to"
          value={mount.wall}
          onChange={(wall) => setMount({ wall })}
          options={PARTITION_WALLS.map((w) => ({ value: w, label: WALL_LABEL[w] }))}
        />
      </Field>
      <Field
        label="Position on the wall"
        aside={<span className="text-xs text-foreground-subtle tabular-nums">{cm} cm from the {from}</span>}
      >
        <input
          aria-label={`Distance from the ${from}`}
          aria-valuetext={`${cm} centimetres from the ${from}`}
          type="range"
          min={Math.round(min * 100)}
          max={Math.round(max * 100)}
          step={5}
          value={cm}
          onChange={(e) => setMount({ along: Number(e.target.value) / 100 })}
          className="w-full accent-highlight"
        />
        <p className="mt-1.5 text-xs text-foreground-subtle">It stops short of the furniture and moves past it.</p>
      </Field>
      <button
        type="button"
        onClick={viewOtherSide}
        className="inline-flex w-full items-center justify-center rounded-md border border-line-strong px-3 py-2 text-label text-foreground-muted transition hover:border-foreground-subtle hover:text-foreground"
      >
        See the other side
      </button>
    </>
  );
}

/** Moves the camera to the face of the partition opposite the one it is in front of now. */
function viewOtherSide() {
  const { partitionSize, partitionMount } = useVisualizerStore.getState();
  const at = cameraPosition();
  const face = at ? partitionFaceAt(partitionSize, partitionMount, at) : 1;
  moveCamera(partitionCameraView(partitionSize, partitionMount, face === 1 ? -1 : 1));
}

/** Custom outside size of the partition frame. It stays joined to its wall and grows into the room. */
function PartitionSizeField() {
  const size = useVisualizerStore((s) => s.partitionSize);
  const setSize = useVisualizerStore((s) => s.setPartitionSize);
  const { width, height } = PARTITION_LIMITS;
  return (
    <Field label="Size">
      <div className="grid grid-cols-2 gap-3">
        <CentimetreInput label="Width" value={size.width} min={width.min} max={width.max} onChange={(w) => setSize({ width: w })} />
        <CentimetreInput label="Height" value={size.height} min={height.min} max={height.max} onChange={(h) => setSize({ height: h })} />
      </div>
      <p className="mt-1.5 text-xs text-foreground-subtle">
        Width {Math.round(width.min * 100)}–{Math.round(width.max * 100)} cm, height {Math.round(height.min * 100)}–
        {Math.round(height.max * 100)} cm (to the ceiling).
      </p>
    </Field>
  );
}

/** Applied design for the selected surface and every option that changes how it looks. */export function SurfaceDetails() {
  const selectedId = useVisualizerStore((s) => s.selectedSurfaceId);
  const applied = useVisualizerStore((s) => (selectedId ? s.surfaces[selectedId] : undefined));
  const updateDesign = useVisualizerStore((s) => s.updateDesign);
  const { remove } = useDesignActions();

  if (!selectedId) {
    return <p className="text-sm text-foreground-muted">Select a wall, the ceiling or the partition to start.</p>;
  }

  const surface = getSurface(selectedId);
  const product = applied ? catalogueService.getProduct(applied.productId) : undefined;
  const design = product?.design;

  if (!applied || !product || !design) {
    return (
      <div className="space-y-5">
        <div className="rounded-lg border border-dashed border-line-strong p-4 text-sm text-foreground-muted">
          <p className="font-medium text-foreground">{surface.label}: plain finish</p>
          <p className="mt-1">Choose a design from the strip below. It will appear on this surface straight away.</p>
        </div>
        {surface.type === 'partition' && (
          <>
            <PartitionPlaceField />
            <PartitionSizeField />
          </>
        )}
        <PaintPicker surfaceId={selectedId} />
      </div>
    );
  }

  const category = catalogueService.getCategory(product.categoryId);
  const pct = Math.round(applied.scale * 100);
  const finish = resolveFinish(design.kind, applied.finish, applied.finishColor);
  const customFinish = finish.id === 'custom';
  const savedFinishColor = isHexColor(applied.finishColor) ? applied.finishColor : undefined;
  // A surface with a hole (the ceiling border) is always laid with framed boards; see computeBorderBoards.
  // A partition always holds one board filling its frame.
  const partition = surface.type === 'partition';
  const fixedLayout = !!surface.hole || partition;
  const panels = !fixedLayout && applied.layout === 'panels';
  const set = (patch: Parameters<typeof updateDesign>[1]) => updateDesign(selectedId, patch);

  return (
    <div className="space-y-5">
      <div className="flex gap-4">
        <img src={product.thumb} alt="" className="h-24 w-20 shrink-0 rounded-md bg-surface-muted object-contain p-1.5 ring-1 ring-line" />
        <div className="min-w-0">
          <p className="text-caption tracking-[0.16em] text-secondary uppercase">{category?.name}</p>
          <p className="mt-0.5 font-display text-2xl leading-tight font-medium">{product.code}</p>
          <p className="text-sm text-foreground-muted">{product.name}</p>
          <p className="text-xs text-foreground-subtle">Material: {product.material ?? 'On request'}</p>
        </div>
      </div>

      {partition && (
        <>
          <PartitionPlaceField />
          <PartitionSizeField />
        </>
      )}

      {!fixedLayout && (
        <Field label="Layout">
          <Segmented<DesignLayout>
            label="Layout"
            value={applied.layout}
            onChange={(layout) => set({ layout })}
            options={[
              { value: 'panels', label: 'Feature panels' },
              { value: 'full', label: surface.type === 'ceiling' ? 'Full ceiling' : 'Full wall' },
            ]}
          />
        </Field>
      )}

      {panels && (
        <Field label="Number of panels">
          <Segmented<PanelCount>
            label="Number of panels"
            value={applied.panelCount}
            onChange={(panelCount) => set({ panelCount })}
            options={[
              { value: 1, label: '1' },
              { value: 2, label: '2' },
              { value: 3, label: '3' },
            ]}
          />
        </Field>
      )}

      <Field
        label="Finish"
        aside={
          <span className="text-xs text-foreground-subtle">
            {customFinish ? `Custom ${finish.color.toUpperCase()}` : finish.label}
          </span>
        }
      >
        <Swatches
          label="Finish"
          value={finish.id}
          onChange={(id) => set({ finish: id as FinishId })}
          items={finishesFor(design.kind)
            .filter((f) => f.id !== 'custom')
            .map((f) => ({
              id: f.id,
              label: f.label,
              color: f.color,
              image: f.wood ? WALNUT_URL : f.photo ? product.thumb : undefined,
            }))}
          custom={
            isFinishAllowed(design.kind, 'custom')
              ? {
                  color: savedFinishColor ?? (finish.photo ? FINISHES.custom.color : finish.color),
                  selected: customFinish,
                  saved: !!savedFinishColor,
                  onPick: (hex) => set({ finish: 'custom', finishColor: hex }),
                }
              : undefined
          }
        />
      </Field>

      <label className="relative flex cursor-pointer items-center justify-between gap-3 text-sm">
        <span>
          LED backlight
          <span className="block text-xs text-foreground-subtle">
            {partition ? 'Warm light from inside the frame' : `Warm light behind the ${panels ? 'panels' : 'boards'}`}
          </span>
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={applied.backlight}
          onChange={(e) => set({ backlight: e.target.checked })}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className="relative h-6 w-11 shrink-0 rounded-full bg-neutral transition peer-checked:bg-highlight peer-focus-visible:outline-2 peer-focus-visible:outline-highlight after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-surface after:shadow-sm after:transition peer-checked:after:translate-x-5"
        />
      </label>

      <Field label={panels ? 'Panel size' : 'Pattern size'} aside={<span className="text-xs text-foreground-subtle tabular-nums">{pct}%</span>}>
        <input
          aria-label={panels ? 'Panel size' : 'Pattern size'}
          type="range"
          min={MIN_SCALE * 100}
          max={MAX_SCALE * 100}
          step={5}
          value={pct}
          onChange={(e) => set({ scale: Number(e.target.value) / 100 })}
          className="w-full accent-highlight"
        />
      </Field>

      <Field label="Direction">
        <Segmented
          label="Direction"
          value={applied.rotation}
          onChange={(rotation) => set({ rotation })}
          options={[
            { value: 0, label: 'Vertical' },
            { value: 90, label: 'Horizontal' },
          ]}
        />
      </Field>

      {/* A carved partition has no painted panel: the room shows through its cut-outs. */}
      {!partition && <PaintPicker surfaceId={selectedId} />}

      {design.tileSizeSource === 'preview-default' && (
        <p className="text-xs leading-relaxed text-foreground-subtle">
          Sizes and finishes here are a preview. Exact panel sizes, thickness and finish are confirmed with your quotation.
        </p>
      )}

      <div className="flex gap-2">
        <p className="flex-1 self-center text-xs text-foreground-muted">Pick another design below to replace it.</p>
        <button
          type="button"
          onClick={() => remove(selectedId)}
          className="inline-flex items-center gap-1.5 rounded-md border border-line-strong px-3 py-2 text-label text-foreground-muted transition hover:border-danger-line hover:text-danger"
        >
          <Icon name="trash" className="size-4" /> Remove
        </button>
      </div>
    </div>
  );
}

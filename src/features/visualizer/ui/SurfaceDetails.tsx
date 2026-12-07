import type { ReactNode } from 'react';
import { Icon } from '../../../components/common/Icon';
import { catalogueService } from '../../../services/catalogueService';
import { useVisualizerStore } from '../../../store/visualizerStore';
import type { DesignLayout, PanelCount, SurfaceId } from '../../../types/visualizer';
import { useDesignActions } from '../hooks/useDesignActions';
import { FINISHES, finishesFor, isFinishAllowed, PAINTS } from '../materials/finishes';
import { MAX_SCALE, MIN_SCALE } from '../materials/textureTransform';
import { getSurface } from '../rooms/livingRoom';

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

function Swatches({ items, value, onChange, label }: {
  items: { id: string; label: string; color: string; image?: string }[];
  value: string;
  onChange(id: string): void;
  label: string;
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
    </div>
  );
}

function PaintPicker({ surfaceId }: { surfaceId: SurfaceId }) {
  const surface = getSurface(surfaceId);
  const paint = useVisualizerStore((s) => s.paints[surfaceId]) ?? surface.defaultPaint;
  const setPaint = useVisualizerStore((s) => s.setPaint);
  return (
    <Field
      label={surface.type === 'ceiling' ? 'Ceiling colour' : 'Wall colour'}
      aside={<span className="text-xs text-foreground-subtle">{PAINTS.find((p) => p.id === paint)?.label}</span>}
    >
      <Swatches items={PAINTS} value={paint} onChange={(id) => setPaint(surfaceId, id as typeof paint)} label="Paint colour" />
    </Field>
  );
}

/** Applied design for the selected surface and every option that changes how it looks. */
export function SurfaceDetails() {
  const selectedId = useVisualizerStore((s) => s.selectedSurfaceId);
  const applied = useVisualizerStore((s) => (selectedId ? s.surfaces[selectedId] : undefined));
  const updateDesign = useVisualizerStore((s) => s.updateDesign);
  const { remove } = useDesignActions();

  if (!selectedId) {
    return <p className="text-sm text-foreground-muted">Select a wall or the ceiling to start.</p>;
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
        <PaintPicker surfaceId={selectedId} />
      </div>
    );
  }

  const category = catalogueService.getCategory(product.categoryId);
  const pct = Math.round(applied.scale * 100);
  const finishId = isFinishAllowed(design.kind, applied.finish) ? applied.finish : finishesFor(design.kind)[0].id;
  const panels = applied.layout === 'panels';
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

      <Field label="Finish" aside={<span className="text-xs text-foreground-subtle">{FINISHES[finishId].label}</span>}>
        <Swatches
          label="Finish"
          value={finishId}
          onChange={(id) => set({ finish: id as typeof finishId })}
          items={finishesFor(design.kind).map((f) => ({
            id: f.id,
            label: f.label,
            color: f.color,
            image: f.wood ? '/assets/textures/smoked_walnut_veneer/diffuse.jpg' : f.photo ? product.thumb : undefined,
          }))}
        />
      </Field>

      <label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
        <span>
          LED backlight
          <span className="block text-xs text-foreground-subtle">Warm light behind the {panels ? 'panels' : 'boards'}</span>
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

      <PaintPicker surfaceId={selectedId} />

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

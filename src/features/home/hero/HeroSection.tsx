import { lazy, Suspense, useEffect, useRef, useState, type RefObject } from 'react';
import { Icon } from '../../../components/common/Icon';
import { categories } from '../../../data/categories';
import type { CarveStatus } from './CncScene';

// Three.js loads in its own chunk, after the headline and buttons are on screen.
const CncScene = lazy(() => import('./CncScene'));

let webglSupport: boolean | undefined;

/**
 * Checked once per page load. The test context is released straight away: browsers keep
 * only about 16 live WebGL contexts and drop the oldest (the 3D scene on screen) beyond that.
 */
function hasWebGL(): boolean {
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

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

/** True while the element is at least partly on screen. */
function useOnScreen(ref: RefObject<HTMLElement | null>): boolean {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return visible;
}

const mm = (n: number) => n.toString().padStart(4, '\u2007');

/** Machine controller readout over the animation. */
function Readout({ status }: { status: CarveStatus | null }) {
  if (!status) return null;
  const pct = Math.round(status.progress * 100);
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative mx-auto -mt-2 w-full max-w-xs rounded-md sm:absolute sm:bottom-5 sm:left-5 sm:mx-0 sm:mt-0 sm:w-60 bg-background/85 p-3 shadow-md ring-1 ring-line backdrop-blur-sm"
    >
      <div className="flex items-center justify-between gap-2 text-caption tracking-[0.14em] uppercase">
        <span className="flex items-center gap-1.5 text-foreground-muted">
          <span className={`size-1.5 rounded-full ${status.phase === 'carving' ? 'animate-pulse bg-secondary' : 'bg-foreground-subtle'}`} />
          {status.phase === 'carving' ? 'Carving' : 'Finished'}
        </span>
        <span className="font-mono text-foreground-subtle">{status.phase === 'carving' ? '18,000 RPM' : 'Spindle off'}</span>
      </div>
      <p className="mt-1.5 truncate font-display text-lg leading-tight text-foreground">{status.design}</p>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface-strong">
        <div className="h-full rounded-full bg-secondary" style={{ width: `${pct}%` }} />
      </div>
      <dl className="mt-2 grid grid-cols-4 gap-1 font-mono text-caption text-foreground-muted">
        {(
          [
            ['X', mm(status.x)],
            ['Y', mm(status.y)],
            ['Z', mm(status.z)],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="flex gap-1">
            <dt className="text-foreground-subtle">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
        <div className="text-right text-foreground">{pct}%</div>
      </dl>
    </div>
  );
}

function MachineStage() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [webgl] = useState(hasWebGL);
  const [status, setStatus] = useState<CarveStatus | null>(null);
  const reduced = usePrefersReducedMotion();
  const onScreen = useOnScreen(stageRef);

  return (
    <div className="relative w-full">
      <div
        ref={stageRef}
        role="img"
        aria-label="Animation: a CNC machine carves a decorative mirror frame into an MDF sheet, then lifts the finished piece to show it."
        className="relative aspect-square w-full sm:aspect-[4/3] lg:aspect-auto lg:h-[min(74dvh,660px)]"
      >
        {/* Drawing-sheet grid behind the machine */}
        <div
          aria-hidden="true"
          className="absolute inset-0 [background-image:linear-gradient(var(--color-line)_1px,transparent_1px),linear-gradient(90deg,var(--color-line)_1px,transparent_1px)] [background-size:32px_32px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]"
        />
        {webgl ? (
          <Suspense fallback={<p className="absolute inset-0 grid place-items-center text-sm text-foreground-subtle">Starting the machineâ€¦</p>}>
            <div className="absolute inset-0">
              <CncScene paused={!onScreen} reducedMotion={reduced} onStatus={setStatus} />
            </div>
          </Suspense>
        ) : (
          <img
            src="/catalogue/ASK-7001/image.webp"
            alt=""
            className="absolute inset-0 m-auto max-h-full max-w-full rounded-md object-contain p-8"
          />
        )}
      </div>
      {/* Below the machine on phones, over its corner on larger screens. */}
      {webgl && <Readout status={status} />}
    </div>
  );
}

export function HeroSection() {
  return (
    <section className="relative overflow-hidden" aria-labelledby="hero-title">
      <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 pt-8 pb-12 sm:px-6 lg:min-h-[calc(100dvh-4rem)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-4 lg:py-10">
        <div className="max-w-xl">
          <p className="text-caption font-medium tracking-[0.22em] text-secondary uppercase">CNC Carving &amp; Engraving</p>
          <h1 id="hero-title" className="mt-4 font-display text-5xl leading-[1.05] font-semibold text-foreground sm:text-6xl">
            Designs cut with machine precision
          </h1>
          <p className="mt-5 text-base leading-relaxed text-foreground-muted sm:text-lg">
            Mirror frames, grill boards, 3D and wave panels, carved on our CNC machines to your size. Pick a design,
            see it on your wall, and we carve it.
          </p>
          <div className="mt-8">
            <a
              href="#visualizer"
              className="inline-flex items-center justify-center rounded-md bg-primary px-6 py-3 text-sm font-medium text-on-primary shadow-md transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
            >
              Design your space
            </a>
          </div>
          <ul className="mt-10 flex flex-wrap gap-2" aria-label="What we make">
            {categories.map((c) => (
              <li key={c.id} className="rounded-full bg-surface-muted px-3 py-1 text-label text-foreground-muted">
                {c.name}
              </li>
            ))}
          </ul>
        </div>
        <MachineStage />
      </div>
      <a
        href="#visualizer"
        className="absolute bottom-4 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-1 rounded-md px-3 py-1 text-caption tracking-[0.18em] text-foreground-subtle uppercase transition hover:text-foreground lg:flex"
      >
        Scroll to try it on your wall
        <Icon name="chevronDown" className="size-5 motion-safe:animate-bounce" />
      </a>
    </section>
  );
}

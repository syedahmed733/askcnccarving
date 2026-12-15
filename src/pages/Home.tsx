import { lazy, Suspense, useEffect, useRef, useState, type RefObject } from 'react';
import { HeroSection } from '../features/home/hero/HeroSection';

// The 3D room (HDRI, furniture, textures) downloads only once the visitor starts scrolling to it.
const VisualizerSection = lazy(() => import('../features/visualizer/VisualizerSection'));

/** True once any part of the element has scrolled into view. Stays true. */
function useNearViewport(ref: RefObject<HTMLElement | null>): boolean {
  const [near, setNear] = useState(() => window.location.hash === '#visualizer');
  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true));
    io.observe(el);
    return () => io.disconnect();
  }, [ref, near]);
  return near;
}

export default function HomePage() {
  const visualizerRef = useRef<HTMLElement>(null);
  const showVisualizer = useNearViewport(visualizerRef);
  const placeholder = <div className="grid h-full place-items-center text-sm text-foreground-muted">Preparing your room…</div>;

  return (
    <div id="top" className="min-h-dvh bg-background text-foreground">
      <header className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6">
        <a href="#top" className="flex items-center gap-3 rounded-md" aria-label="ASK CNC Carving, back to top">
          <img src="/brand/ask-mark.png" alt="" width={40} height={40} className="h-10 w-10 rounded-md" />
          <span className="font-display text-xl font-semibold tracking-wide">ASK CNC Carving</span>
        </a>
        <a
          href="#visualizer"
          className="ml-auto rounded-md px-3 py-2 text-label text-foreground-muted transition hover:bg-surface-muted hover:text-foreground"
        >
          Visualizer
        </a>
      </header>
      <main>
        <HeroSection />
        <section
          ref={visualizerRef}
          id="visualizer"
          aria-labelledby="visualizer-title"
          className="h-dvh border-t border-line"
        >
          {showVisualizer ? <Suspense fallback={placeholder}><VisualizerSection /></Suspense> : placeholder}
        </section>
      </main>
    </div>
  );
}

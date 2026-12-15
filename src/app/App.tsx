import { lazy, Suspense } from 'react';

// One page for now: the hero, with the visualizer below it. Routing for the
// rest of the website arrives in Step 2.
const HomePage = lazy(() => import('../pages/Home'));

export function App() {
  return (
    <Suspense fallback={<div className="grid h-dvh place-items-center bg-background text-sm text-foreground-muted">Loading…</div>}>
      <HomePage />
    </Suspense>
  );
}

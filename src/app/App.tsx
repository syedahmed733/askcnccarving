import { lazy, Suspense } from 'react';

// Step 1 ships the visualizer prototype only. Routing and the rest of the
// website arrive in Step 2; the visualizer stays lazy-loaded so Three.js is
// not part of the other pages' bundle.
const VisualizerPage = lazy(() => import('../pages/Visualizer'));

export function App() {
  return (
    <Suspense
      fallback={<div className="grid h-dvh place-items-center bg-background text-sm text-foreground-muted">Preparing your room…</div>}
    >
      <VisualizerPage />
    </Suspense>
  );
}

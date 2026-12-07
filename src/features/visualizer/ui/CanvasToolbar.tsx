import { useEffect, useState, type RefObject } from 'react';
import { Icon, type IconName } from '../../../components/common/Icon';
import { dollyCamera, resetCamera } from '../canvas/cameraBridge';

function ToolButton({ icon, label, onClick }: { icon: IconName; label: string; onClick(): void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="grid size-10 place-items-center text-foreground transition first:rounded-t-md last:rounded-b-md hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-highlight"
    >
      <Icon name={icon} />
    </button>
  );
}

export function CanvasToolbar({ fullscreenTarget }: { fullscreenTarget: RefObject<HTMLElement | null> }) {
  const [canFullscreen, setCanFullscreen] = useState(false);
  useEffect(() => setCanFullscreen(!!document.fullscreenEnabled), []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void fullscreenTarget.current?.requestFullscreen();
  };

  return (
    <div className="flex flex-col divide-y divide-line rounded-md bg-background/95 shadow-md ring-1 ring-line backdrop-blur">
      <ToolButton icon="plus" label="Zoom in" onClick={() => dollyCamera(0.7)} />
      <ToolButton icon="minus" label="Zoom out" onClick={() => dollyCamera(-0.7)} />
      <ToolButton icon="reset" label="Reset view" onClick={resetCamera} />
      {canFullscreen && <ToolButton icon="expand" label="Full screen" onClick={toggleFullscreen} />}
    </div>
  );
}

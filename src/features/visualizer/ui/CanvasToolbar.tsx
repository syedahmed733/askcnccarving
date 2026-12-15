import { useEffect, useState, type RefObject } from 'react';
import { Icon, type IconName } from '../../../components/common/Icon';
import { useVisualizerStore } from '../../../store/visualizerStore';
import { dollyCamera, resetCamera } from '../canvas/cameraBridge';
import { getSurface } from '../rooms/livingRoom';
import { useAnnouncer } from './announcer';

function ToolButton({ icon, label, onClick, pressed }: {
  icon: IconName;
  label: string;
  onClick(): void;
  /** Set for on/off buttons. */
  pressed?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className={`grid size-10 place-items-center transition first:rounded-t-md last:rounded-b-md hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-highlight ${
        pressed ? 'text-highlight' : 'text-foreground'
      }`}
    >
      <Icon name={icon} />
    </button>
  );
}

/** Turns the LED backlight of the selected surface's design on or off. Same setting as the switch in the side panel. */
function BacklightButton() {
  const selectedId = useVisualizerStore((s) => s.selectedSurfaceId);
  const backlight = useVisualizerStore((s) => (selectedId ? s.surfaces[selectedId]?.backlight : undefined));
  const updateDesign = useVisualizerStore((s) => s.updateDesign);
  const announce = useAnnouncer((s) => s.announce);

  // Only a surface with a design has a backlight to switch.
  if (!selectedId || backlight === undefined) return null;

  const toggle = () => {
    updateDesign(selectedId, { backlight: !backlight });
    announce(`${getSurface(selectedId).label}: LED light ${backlight ? 'off' : 'on'}.`);
  };

  return (
    <ToolButton
      icon="bulb"
      label={backlight ? 'Turn LED light off' : 'Turn LED light on'}
      pressed={backlight}
      onClick={toggle}
    />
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
      <BacklightButton />
    </div>
  );
}

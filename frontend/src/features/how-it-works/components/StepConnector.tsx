const X_LEFT = 228;
const X_RIGHT = 748;
const RADIUS = 18;
const MID_Y = 70;
const HEIGHT = 140;

/** Dashed S-curve connector linking alternating step preview cards in the workflow timeline. */
export default function StepConnector({
  fromSide,
}: {
  fromSide: 'left' | 'right';
}): React.JSX.Element {
  const startX = fromSide === 'right' ? X_RIGHT : X_LEFT;
  const endX = fromSide === 'right' ? X_LEFT : X_RIGHT;
  const stepX = fromSide === 'right' ? -RADIUS : RADIUS;

  const path = [
    `M ${startX} 0`,
    `L ${startX} ${MID_Y - RADIUS}`,
    `Q ${startX} ${MID_Y} ${startX + stepX} ${MID_Y}`,
    `L ${endX - stepX} ${MID_Y}`,
    `Q ${endX} ${MID_Y} ${endX} ${MID_Y + RADIUS}`,
    `L ${endX} ${HEIGHT}`,
  ].join(' ');

  return (
    <div aria-hidden="true">
      <div className="my-6 flex justify-center lg:hidden">
        <span className="h-16 border-l-2 border-dashed border-neutral-300 dark:border-white/25" />
      </div>
      <div className="hidden h-40 w-full py-3 lg:block">
        <svg
          viewBox={`0 0 976 ${HEIGHT}`}
          preserveAspectRatio="none"
          className="size-full text-neutral-300 dark:text-white/25"
          fill="none"
        >
          <path
            d={path}
            stroke="currentColor"
            strokeWidth="1.75"
            strokeDasharray="6 6"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
    </div>
  );
}

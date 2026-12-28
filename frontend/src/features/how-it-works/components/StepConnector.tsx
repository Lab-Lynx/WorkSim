const X_LEFT = 228;
const X_RIGHT = 748;
const RADIUS = 16;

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
    `L ${startX} ${40 - RADIUS}`,
    `Q ${startX} 40 ${startX + stepX} 40`,
    `L ${endX - stepX} 40`,
    `Q ${endX} 40 ${endX} ${40 + RADIUS}`,
    `L ${endX} 80`,
  ].join(' ');

  return (
    <div aria-hidden="true">
      <div className="my-4 flex justify-center lg:hidden">
        <span className="h-10 border-l border-dashed border-border dark:border-white/15" />
      </div>
      <div className="hidden h-24 w-full py-2 lg:block">
        <svg
          viewBox="0 0 976 80"
          preserveAspectRatio="none"
          className="size-full text-border dark:text-white/15"
          fill="none"
        >
          <path
            d={path}
            stroke="currentColor"
            strokeWidth="1.5"
            strokeDasharray="5 5"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
    </div>
  );
}

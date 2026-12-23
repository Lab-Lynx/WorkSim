import type { Explainer } from '@/content/explainers';

export default function ExplainerLines({
  explainer,
}: {
  explainer: Explainer;
}): React.JSX.Element {
  return (
    <dl className="flex flex-col gap-3 text-sm leading-relaxed">
      <div>
        <dt className="sr-only">What it is</dt>
        <dd>{explainer.whatItIs}</dd>
      </div>
      <div>
        <dt className="text-xs font-semibold">On WorkSim</dt>
        <dd className="text-muted-foreground">{explainer.onWorkSim}</dd>
      </div>
      <div>
        <dt className="text-xs font-semibold">At work</dt>
        <dd className="text-muted-foreground">{explainer.atWork}</dd>
      </div>
    </dl>
  );
}

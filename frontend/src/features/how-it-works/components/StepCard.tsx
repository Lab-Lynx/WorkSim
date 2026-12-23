import type { HowItWorksStep } from '@/content/how-it-works';

/** One step: the text on one side, a small dark window on the other. */
export default function StepCard({
  step,
  number,
}: {
  step: HowItWorksStep;
  number: number;
}): React.JSX.Element {
  return (
    <li className="grid overflow-hidden rounded-2xl border border-border bg-card lg:grid-cols-2">
      <div className="flex flex-col gap-4 p-6 sm:p-10">
        <p className="flex gap-2 font-mono text-xs uppercase">
          <span className="text-brand-strong dark:text-brand" aria-hidden="true">
            [ {String(number).padStart(2, '0')} ]
          </span>
          <span className="sr-only">Step {number}: </span>
          {step.label}
        </p>
        <h3 className="text-2xl tracking-tight sm:text-3xl">{step.title}</h3>
        {step.text.map((paragraph) => (
          <p key={paragraph} className="leading-relaxed text-muted-foreground">
            {paragraph}
          </p>
        ))}
        {step.note && (
          <div className="rounded-xl bg-secondary p-4 text-sm">
            <p className="mb-1.5 font-semibold">{step.note.title}</p>
            <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
              {step.note.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <div className="flex items-center justify-center bg-secondary p-6 sm:p-10">
        <div className="w-full max-w-md overflow-hidden rounded-xl bg-neutral-950 text-neutral-100 shadow-xl">
          <p className="flex items-center gap-1.5 border-b border-white/10 px-4 py-3 text-xs text-neutral-400">
            <span aria-hidden="true" className="flex gap-1.5 pr-2">
              <span className="size-2 rounded-full bg-brand" />
              <span className="size-2 rounded-full bg-white/20" />
              <span className="size-2 rounded-full bg-white/20" />
            </span>
            {step.preview.title}
          </p>
          <ul className="space-y-2.5 p-5 font-mono text-[13px] leading-relaxed">
            {step.preview.lines.map((line) => (
              <li key={line} className="break-words whitespace-pre-wrap">
                {line}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </li>
  );
}

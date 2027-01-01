import { ArrowRight, Check } from 'lucide-react';
import type { HowItWorksStep } from '@/content/how-it-works';
import { cn } from '@/lib/utils';
import StepConnector from './StepConnector';

function WindowFrame({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <div className="w-full max-w-[460px] overflow-hidden rounded-[14px] border border-white/[0.08] bg-[#0c0c0d] p-5 text-white shadow-[0_24px_60px_-15px_rgba(0,0,0,0.28)] sm:p-6">
      <div className="mb-5 flex items-center justify-between border-b border-white/[0.08] pb-4">
        <span aria-hidden="true" className="flex gap-1.5">
          <span className="size-2.5 rounded-full bg-white/20" />
          <span className="size-2.5 rounded-full bg-white/20" />
          <span className="size-2.5 rounded-full bg-white/20" />
        </span>
        <span className="font-mono text-[11px] text-white/70">{title}</span>
      </div>
      {children}
    </div>
  );
}

function StepPreview({ number, step }: { number: number; step: HowItWorksStep }) {
  switch (number) {
    case 1:
      return (
        <WindowFrame title="setup">
          <p className="text-xs font-medium text-white/80">Connect GitHub</p>
          <div className="mt-2.5 flex items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-white/[0.02] px-4 py-3">
            <span className="h-2 w-28 rounded-full bg-white/20" />
            <span className="rounded-md border border-white/15 bg-white/[0.06] px-3 py-1 text-[11px] font-medium text-white/85">
              Connect
            </span>
          </div>
          <p className="mt-5 text-xs font-medium text-white/80">Choose a track</p>
          <div className="mt-2.5 grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-[#e07a4b] bg-[#e07a4b]/[0.06] px-4 py-3.5">
              <p className="text-xs font-semibold text-white">React</p>
              <span className="mt-2 block h-1.5 w-10 rounded-full bg-white/25" />
            </div>
            <div className="rounded-lg border border-white/[0.08] bg-white/[0.02] px-4 py-3.5">
              <p className="text-xs font-semibold text-white/85">Node.js / Express</p>
              <span className="mt-2 block h-1.5 w-14 rounded-full bg-white/15" />
            </div>
          </div>
          <div className="mt-5 flex h-9 w-full items-center justify-center rounded-lg bg-white text-xs font-semibold text-[#0a0a0a]">
            Continue
          </div>
        </WindowFrame>
      );

    case 2:
      return (
        <WindowFrame title="ticket">
          <p className="font-mono text-[11px] font-medium text-[#e07a4b]">WS-104</p>
          <p className="mt-1.5 text-sm font-semibold text-white">
            Add pagination to the activity feed
          </p>
          <p className="mt-5 text-[11px] font-medium text-white/75">Acceptance criteria</p>
          <div className="mt-2.5 space-y-2.5">
            {['w-2/5', 'w-3/5', 'w-1/3'].map((width) => (
              <div key={width} className="flex items-center gap-2.5">
                <span className="size-3.5 shrink-0 rounded-[3px] border border-white/20" />
                <span className={cn('h-1.5 rounded-full bg-white/20', width)} />
              </div>
            ))}
          </div>
          <div className="mt-6 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5">
            <div className="flex items-center gap-2">
              <span className="size-2 rounded-full bg-[#e07a4b]" />
              <span className="text-[11px] font-medium text-white/85">AI mentor</span>
            </div>
            <div className="mt-3 flex items-center justify-between rounded-lg border border-white/[0.08] bg-[#09090a] px-3 py-2.5 text-[11px] text-white/70">
              <span>Ask a question...</span>
              <ArrowRight className="size-3.5 text-white/70" aria-hidden="true" />
            </div>
          </div>
        </WindowFrame>
      );

    case 3:
      return (
        <WindowFrame title="VS Code">
          <div className="space-y-2.5 font-mono text-[11px]">
            {[
              { n: 1, w: 'w-1/3', c: 'bg-white/35' },
              { n: 2, w: 'w-1/2', c: 'bg-white/35' },
              { n: 3, w: 'w-1/4', c: 'bg-[#c25020]' },
              { n: 4, w: 'w-2/5', c: 'bg-white/80' },
              { n: 5, w: 'w-3/5', c: 'bg-white/30' },
              { n: 6, w: 'w-2/5', c: 'bg-white/15' },
            ].map(({ n, w, c }) => (
              <div key={n} className="flex items-center gap-4">
                <span className="w-3 text-white/60">{n}</span>
                <span className={cn('h-1.5 rounded-full', w, c)} />
              </div>
            ))}
          </div>
          <div className="mt-6 border-t border-white/[0.08] pt-4">
            <p className="text-[10px] font-medium tracking-[0.08em] text-white/70 uppercase">
              Terminal
            </p>
            <div className="mt-2.5 flex items-center justify-between font-mono text-[11px]">
              <span className="text-white/80">$ pnpm test</span>
              <span className="text-[#3ecf8e]">tests passing</span>
            </div>
          </div>
        </WindowFrame>
      );

    case 4:
      return (
        <WindowFrame title="GitHub">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-white">Pull request</p>
              <p className="mt-1 font-mono text-[11px] text-white/70">
                feature/pagination → main
              </p>
            </div>
            <span className="rounded-full border border-[#22a06b]/50 bg-[#22a06b]/15 px-3 py-0.5 text-[10px] font-medium text-[#3ecf8e]">
              Open
            </span>
          </div>
          <span className="mt-5 block h-1.5 w-full rounded-full bg-white/15" />
          <span className="mt-2.5 block h-1.5 w-3/4 rounded-full bg-white/10" />
          <p className="mt-6 text-[11px] font-medium text-white/80">Submit your PR link</p>
          <div className="mt-2 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5 font-mono text-[11px] text-white/70">
            https://github.com/.../pull/12
          </div>
          <div className="mt-4 flex h-9 w-full items-center justify-center rounded-lg bg-white text-xs font-semibold text-[#0a0a0a]">
            Submit PR
          </div>
        </WindowFrame>
      );

    case 5:
      return (
        <WindowFrame title="review">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold text-white">Review</p>
            <span className="rounded border border-[#e07a4b]/40 bg-[#e07a4b]/15 px-2.5 py-1 text-[10px] font-medium text-[#f28755]">
              Submission 1: Feedback
            </span>
          </div>
          <div className="mt-4 space-y-2.5">
            {[
              ['w-2/5', 'w-full'],
              ['w-1/2', 'w-5/6'],
              ['w-1/3', 'w-2/3'],
            ].map(([top, bottom], idx) => (
              <div
                key={idx}
                className="space-y-2 rounded-lg border border-white/[0.08] bg-white/[0.03] p-3.5"
              >
                <span className={cn('block h-1.5 rounded-full bg-white/35', top)} />
                <span className={cn('block h-1 rounded-full bg-white/15', bottom)} />
              </div>
            ))}
          </div>
          <p className="mt-4 text-[11px] text-white/70 italic">
            Next steps suggested for each issue
          </p>
        </WindowFrame>
      );

    case 6:
      return (
        <WindowFrame title="diff">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold text-white">Updated changes</p>
            <span className="rounded border border-[#e07a4b]/40 bg-[#e07a4b]/15 px-2.5 py-1 text-[10px] font-medium text-[#f28755]">
              Submission 2: Final evaluation
            </span>
          </div>
          <div className="mt-4 space-y-2.5">
            {['w-3/4', 'w-1/2', 'w-2/3', 'w-4/5'].map((width, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2.5 rounded-lg border border-white/[0.08] bg-white/[0.025] px-3.5 py-2.5"
              >
                <Check className="size-3 shrink-0 text-[#3ecf8e]" aria-hidden="true" />
                <span className={cn('h-1.5 rounded-full bg-white/25', width)} />
              </div>
            ))}
          </div>
          <div className="mt-4 inline-flex h-8 items-center justify-center rounded-lg bg-white px-6 text-xs font-semibold text-[#0a0a0a]">
            Resubmit
          </div>
        </WindowFrame>
      );

    case 7:
      return (
        <WindowFrame title="progress">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-3xl font-bold tracking-tight text-white">96%</p>
              <p className="mt-0.5 text-[11px] text-white/70">Final evaluation</p>
            </div>
            <div className="text-right">
              <p className="text-[10px] text-white/60">Strengths</p>
              <span className="mt-1.5 block h-1.5 w-16 rounded-full bg-[#e07a4b]" />
            </div>
          </div>
          <p className="mt-6 text-[11px] font-medium text-white/80">Strengths &amp; weaknesses</p>
          <div className="mt-2.5 space-y-2.5">
            {[
              { w: 'w-[80%]', c: 'bg-[#e07a4b]' },
              { w: 'w-[60%]', c: 'bg-white/40' },
              { w: 'w-[50%]', c: 'bg-white/30' },
            ].map(({ w, c }, idx) => (
              <div key={idx} className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <span className={cn('block h-full rounded-full', w, c)} />
              </div>
            ))}
          </div>
          <div className="mt-6 flex items-center justify-between rounded-lg border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5">
            <span className="flex items-center gap-2.5">
              <span className="size-2.5 rounded-full bg-white/25" />
              <span className="h-1.5 w-14 rounded-full bg-white/20" />
            </span>
            <span className="font-mono text-[10px] text-white/70">Portfolio</span>
          </div>
        </WindowFrame>
      );

    default:
      return (
        <WindowFrame title={step.preview.title}>
          <ul className="space-y-2.5 font-mono text-[13px] leading-relaxed text-white/80">
            {step.preview.lines.map((line) => (
              <li key={line} className="break-words whitespace-pre-wrap">
                {line}
              </li>
            ))}
          </ul>
        </WindowFrame>
      );
  }
}

/** One step in the alternating workflow timeline with its dark preview card. */
export default function StepCard({
  step,
  number,
  hasConnector = false,
}: {
  step: HowItWorksStep;
  number: number;
  hasConnector?: boolean;
}): React.JSX.Element {
  const isReversed = number % 2 === 0;

  return (
    <li>
      <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div
          className={cn(
            'mx-auto flex w-full max-w-md flex-col lg:mx-0',
            isReversed ? 'lg:order-2 lg:ml-auto' : 'lg:order-1'
          )}
        >
          <p className="flex items-center gap-2 text-xs font-medium tracking-[0.06em] uppercase">
            <span className="font-mono text-brand-strong dark:text-brand" aria-hidden="true">
              [ {String(number).padStart(2, '0')} ]
            </span>
            <span className="sr-only">Step {number}: </span>
            <span className="text-foreground">{step.label}</span>
          </p>
          <p className="mt-4 text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
            Step {number} —
          </p>
          <h3 className="mt-2.5 text-3xl font-bold tracking-[-0.025em] text-foreground sm:text-[2.125rem]">
            {step.title}
          </h3>
          <div className="mt-4 space-y-3 text-[15px] leading-[1.65] text-[#5c5c62] dark:text-muted-foreground">
            {step.text.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>

          {number === 1 && step.note && (
            <div className="mt-6 rounded-xl border-l-[3px] border-[#e07a4b] bg-[#fafafa] px-5 py-4 dark:bg-card/60">
              <p className="text-[11px] font-bold tracking-[0.06em] text-foreground uppercase">
                {step.note.title}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#6b6b70] dark:text-muted-foreground">
                {step.note.items.join(' ')}
              </p>
            </div>
          )}

          {number === 2 && step.note && (
            <>
              <p className="mt-5 text-[13px] font-semibold text-foreground">{step.note.title}:</p>
              <ul className="mt-2.5 space-y-1.5 text-[13px] text-[#5c5c62] dark:text-muted-foreground">
                {step.note.items.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Check
                      className="mt-0.5 size-3.5 shrink-0 text-[#e07a4b]"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-[13px] text-[#5c5c62] italic dark:text-muted-foreground">
                The goal is to understand the problem before jumping into implementation.
              </p>
            </>
          )}

          {number === 3 && (
            <div className="mt-6 rounded-xl border-l-[3px] border-[#e07a4b] bg-[#fafafa] px-5 py-4 dark:bg-card/60">
              <p className="text-xs leading-relaxed text-[#6b6b70] dark:text-muted-foreground">
                WorkSim does not replace your coding environment. It guides the task and review
                workflow while you develop locally.
              </p>
            </div>
          )}
        </div>

        <div
          className={cn(
            'flex w-full justify-center',
            isReversed ? 'lg:order-1 lg:justify-start' : 'lg:order-2 lg:justify-end'
          )}
        >
          <StepPreview number={number} step={step} />
        </div>
      </div>

      {hasConnector && <StepConnector fromSide={isReversed ? 'left' : 'right'} />}
    </li>
  );
}

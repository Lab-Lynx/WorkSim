import type { ReactNode } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  CircleDot,
  Clock,
  Code2,
  Copy,
  Waypoints,
} from 'lucide-react';
import { PRACTICE_INTENT, type FocusArea } from '@/content/how-it-works';
import SectionHeading from '@/features/landing/components/SectionHeading';
import { cn } from '@/lib/utils';

const GRADIENT_FRAME_CLASS =
  'relative flex flex-1 items-center justify-center overflow-hidden rounded-2xl bg-[radial-gradient(80%_70%_at_0%_15%,rgba(226,165,131,0.9),transparent_65%),radial-gradient(70%_60%_at_15%_90%,rgba(218,142,96,0.75),transparent_60%),linear-gradient(135deg,#c99a82,#9f8f8c_55%,#857f80)] p-5 sm:p-7 dark:bg-[linear-gradient(135deg,#7a4128,#4b2f28_45%,#2a2a30)]';

function GitHubMark(): React.JSX.Element {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="size-4" aria-hidden="true">
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

const FOCUS_ICONS: Record<FocusArea['id'], { badgeClass: string; icon: ReactNode }> = {
  tickets: {
    badgeClass: 'bg-amber-500/12 text-amber-500 dark:bg-amber-400/15 dark:text-amber-400',
    icon: <CircleDot className="size-4" aria-hidden="true" />,
  },
  github: {
    badgeClass: 'bg-neutral-900/8 text-neutral-800 dark:bg-white/10 dark:text-white',
    icon: <GitHubMark />,
  },
  tools: {
    badgeClass: 'bg-sky-500/12 text-sky-500 dark:bg-sky-400/15 dark:text-sky-400',
    icon: <Code2 className="size-4" aria-hidden="true" />,
  },
  mentor: {
    badgeClass: 'bg-rose-500/12 text-rose-500 dark:bg-rose-400/15 dark:text-rose-400',
    icon: <Waypoints className="size-4" aria-hidden="true" />,
  },
  rubric: {
    badgeClass: 'bg-violet-500/12 text-violet-500 dark:bg-violet-400/15 dark:text-violet-400',
    icon: <BarChart3 className="size-4" aria-hidden="true" />,
  },
  profile: {
    badgeClass: 'bg-teal-500/12 text-teal-600 dark:bg-teal-400/15 dark:text-teal-400',
    icon: <Clock className="size-4" aria-hidden="true" />,
  },
};

function FocusCard({ area }: { area: FocusArea }): React.JSX.Element {
  const { badgeClass, icon } = FOCUS_ICONS[area.id];

  return (
    <li className="flex flex-1 flex-col justify-between rounded-xl border border-border/70 bg-card p-5 shadow-xs">
      <div className="flex items-start justify-between gap-2">
        <span className={cn('flex size-9 items-center justify-center rounded-lg', badgeClass)}>
          {icon}
        </span>
        <ArrowUpRight className="size-3.5 text-muted-foreground/45" aria-hidden="true" />
      </div>
      <div className="mt-6">
        <h3 className="text-sm font-semibold text-foreground">{area.title}</h3>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{area.description}</p>
      </div>
    </li>
  );
}

function QuickStartShowcase(): React.JSX.Element {
  return (
    <div className={GRADIENT_FRAME_CLASS}>
      <div className="w-full overflow-hidden rounded-xl border border-white/10 bg-[#0d0d10] text-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
          <span aria-hidden="true" className="flex gap-1.5">
            <span className="size-2.5 rounded-full bg-[#ff5f56]" />
            <span className="size-2.5 rounded-full bg-[#ffbd2e]" />
            <span className="size-2.5 rounded-full bg-[#27c93f]" />
          </span>
          <span className="text-[11px] font-medium text-white/60">Quick Start Guide</span>
          <span className="inline-flex items-center gap-1.5 rounded bg-[#143d2b] px-2 py-0.5 font-mono text-[10px] font-medium text-[#3ecf8e]">
            <span className="size-1.5 rounded-full bg-[#3ecf8e]" aria-hidden="true" />
            200 OK · 142ms
          </span>
        </div>

        <div className="grid divide-y divide-white/10 font-mono text-[11px] leading-[1.65] md:grid-cols-2 md:divide-x md:divide-y-0">
          <div className="min-w-0 p-4">
            <div className="mb-3 flex items-center justify-between text-white/70">
              <span>// workflow.ts</span>
              <Copy className="size-3.5" aria-hidden="true" />
            </div>
            <pre className="overflow-x-auto whitespace-pre-wrap text-white/85">
              <code>
                <span className="text-rose-400">import</span>{' '}
                <span className="text-white/95">{'{'} ticket, pr {'}'}</span>{' '}
                <span className="text-rose-400">from</span>{' '}
                <span className="text-emerald-400">&apos;worksim&apos;</span>
                {'\n\n'}
                <span className="text-white/70"># 1. Start ticket branch</span>
                {'\n'}
                <span className="text-sky-300">task</span> = ticket.claim(
                <span className="text-emerald-400">&quot;WS-104&quot;</span>)
                {'\n'}
                <span className="text-sky-300">branch</span> ={' '}
                <span className="text-emerald-400">&quot;feat/ws-104-pagination&quot;</span>
                {'\n\n'}
                <span className="text-white/70"># 2. Build locally &amp; run checks</span>
                {'\n'}
                <span className="text-sky-300">checks</span> = task.run_tests([
                {'\n  '}
                <span className="text-emerald-400">&quot;cursor pagination&quot;</span>,
                {'\n  '}
                <span className="text-emerald-400">&quot;loading state&quot;</span>,
                {'\n  '}
                <span className="text-emerald-400">&quot;empty fallback&quot;</span>,
                {'\n'}])
                {'\n\n'}
                <span className="text-white/70"># 3. Submit PR for rubric review</span>
                {'\n'}
                <span className="text-sky-300">result</span> = pr.submit(
                {'\n  '}url=
                <span className="text-emerald-400">&quot;github.com/.../pull/12&quot;</span>,
                {'\n  '}attempt=<span className="text-amber-300">2</span>
                {'\n'})
              </code>
            </pre>
          </div>

          <div className="min-w-0 p-4">
            <div className="mb-3 flex items-center justify-between text-white/70">
              <span>// Evaluation payload</span>
              <Copy className="size-3.5" aria-hidden="true" />
            </div>
            <pre className="overflow-x-auto whitespace-pre-wrap text-white/75">
              <code>
                {'{'}
                {'\n  '}
                <span className="text-sky-300">&quot;ticket_id&quot;</span>:{' '}
                <span className="text-emerald-400">&quot;WS-104&quot;</span>,
                {'\n  '}
                <span className="text-sky-300">&quot;title&quot;</span>:{' '}
                <span className="text-emerald-400">&quot;Add pagination to activity feed&quot;</span>,
                {'\n  '}
                <span className="text-sky-300">&quot;track&quot;</span>:{' '}
                <span className="text-emerald-400">&quot;React + TypeScript&quot;</span>,
                {'\n  '}
                <span className="text-sky-300">&quot;submission&quot;</span>:{' '}
                <span className="text-amber-300">2</span>,
                {'\n  '}
                <span className="text-sky-300">&quot;status&quot;</span>:{' '}
                <span className="text-emerald-400">&quot;evaluated&quot;</span>,
                {'\n  '}
                <span className="text-sky-300">&quot;score&quot;</span>:{' '}
                <span className="text-amber-300">96</span>,
                {'\n  '}
                <span className="text-sky-300">&quot;rubric&quot;</span>: {'{'}
                {'\n    '}
                <span className="text-sky-300">&quot;requirements&quot;</span>:{' '}
                <span className="text-amber-300">40</span>,
                {'\n    '}
                <span className="text-sky-300">&quot;correctness&quot;</span>:{' '}
                <span className="text-amber-300">24</span>,
                {'\n    '}
                <span className="text-sky-300">&quot;code_quality&quot;</span>:{' '}
                <span className="text-amber-300">18</span>,
                {'\n    '}
                <span className="text-sky-300">&quot;communication&quot;</span>:{' '}
                <span className="text-amber-300">14</span>
                {'\n  '}
                {'}'},
                {'\n  '}
                <span className="text-sky-300">&quot;tests_passing&quot;</span>:{' '}
                <span className="text-violet-300">true</span>,
                {'\n  '}
                <span className="text-sky-300">&quot;profile_recorded&quot;</span>:{' '}
                <span className="text-violet-300">true</span>
                {'\n'}
                {'}'}
              </code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Six focus areas around a central workflow/evaluation preview. */
export default function PracticeIntentSection(): React.JSX.Element {
  return (
    <section
      aria-labelledby="practice-intent-heading"
      className="bg-muted px-6 py-24 dark:bg-card/30"
    >
      <div className="mx-auto max-w-6xl">
        <SectionHeading
          id="practice-intent-heading"
          eyebrow={PRACTICE_INTENT.eyebrow}
          title={PRACTICE_INTENT.title}
          text={PRACTICE_INTENT.description}
          align="left"
        />

        <div className="mt-14 grid items-stretch gap-6 lg:grid-cols-[248px_1fr_248px] xl:grid-cols-[260px_1fr_260px]">
          <div className="flex flex-col">
            <p className="mb-3 text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
              {PRACTICE_INTENT.platformsLabel}
            </p>
            <ul className="flex flex-1 flex-col gap-4">
              {PRACTICE_INTENT.platforms.map((area) => (
                <FocusCard key={area.id} area={area} />
              ))}
            </ul>
          </div>

          <div className="flex flex-col pt-0 lg:pt-[27px]">
            <QuickStartShowcase />
          </div>

          <div className="flex flex-col">
            <p className="mb-3 text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase lg:text-right">
              {PRACTICE_INTENT.automationsLabel}
            </p>
            <ul className="flex flex-1 flex-col gap-4">
              {PRACTICE_INTENT.automations.map((area) => (
                <FocusCard key={area.id} area={area} />
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

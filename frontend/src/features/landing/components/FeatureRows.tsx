import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion, useScroll, useTransform, type MotionValue } from 'framer-motion';
import { ArrowUp, BadgeCheck, Check } from 'lucide-react';
import { CERTIFICATE_TEXT, FEATURES } from '@/content/landing';
import { cn } from '@/lib/utils';
import SectionHeading from './SectionHeading';
import { BrandLogo } from '@/components/common/BrandLogo';

const DARK_PANEL =
  'w-full max-w-md rounded-2xl border border-white/[0.06] bg-[#101012] p-6 text-white shadow-2xl sm:p-7';

const RIGHT_BOX_CLASS =
  'relative flex h-[547px] w-full max-w-[546px] items-center justify-center justify-self-center overflow-hidden rounded-2xl bg-[radial-gradient(80%_70%_at_0%_15%,rgba(226,165,131,0.9),transparent_65%),radial-gradient(70%_60%_at_15%_90%,rgba(218,142,96,0.75),transparent_60%),linear-gradient(135deg,#c99a82,#9f8f8c_55%,#857f80)] p-6 sm:p-10 lg:w-[546px] dark:bg-[linear-gradient(135deg,#7a4128,#4b2f28_45%,#2a2a30)]';

const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)';
const REDUCED_MOTION_MEDIA_QUERY = '(prefers-reduced-motion: reduce)';
const DOT_PITCH_PX = 18; // 6px dot + 12px gap
const HOLD_HALF_WINDOW = 0.055;
const TEXT_PREVIEW_OFFSET_PX = 460;
const CARD_SLIDE_OFFSET_PX = 140;

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query]);

  return matches;
}

/** Maps scroll progress [0, 1] to feature index [0, count - 1] with hold plateaus at each feature. */
function buildActiveIndexCurve(count: number, hold: number): [number[], number[]] {
  if (count <= 1) return [[0, 1], [0, 0]];
  const step = 1 / (count - 1);
  const inputs: number[] = [];
  const outputs: number[] = [];

  for (let i = 0; i < count; i++) {
    const center = i * step;
    if (i > 0) {
      inputs.push(center - hold);
      outputs.push(i);
    } else {
      inputs.push(0);
      outputs.push(0);
    }
    if (i < count - 1) {
      inputs.push(center + hold);
      outputs.push(i);
    } else {
      inputs.push(1);
      outputs.push(i);
    }
  }

  return [inputs, outputs];
}

function StaticStepIndicator({ activeIndex, total }: { activeIndex: number; total: number }) {
  return (
    <div aria-hidden className="hidden flex-col items-center justify-center gap-2 lg:flex">
      {Array.from({ length: total }, (_, index) => (
        <span
          key={index}
          className={cn(
            'rounded-full transition-colors',
            index === activeIndex ? 'h-6 w-1.5 bg-brand' : 'size-1 bg-foreground/25'
          )}
        />
      ))}
    </div>
  );
}

function AutomatedEvaluationPreview() {
  const bars = [
    { width: '80%', active: true },
    { width: '60%', active: false },
    { width: '50%', active: false },
    { width: '66%', active: false },
  ];

  return (
    <div className={DARK_PANEL}>
      <p className="text-xs font-medium text-white/90">Progress</p>
      <div className="mt-4 border-t border-white/10 pt-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-4xl font-bold tracking-tight">96%</p>
            <p className="mt-1 text-xs text-white/55">Final evaluation</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-white/75">Strengths</p>
            <div aria-hidden className="mt-2 ml-auto h-1.5 w-14 rounded-full bg-brand" />
          </div>
        </div>

        <p className="mt-8 text-xs font-medium text-white/90">Strengths &amp; weaknesses</p>
        <div aria-hidden className="mt-3 space-y-3">
          {bars.map(({ width, active }, index) => (
            <div key={index} className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className={cn('h-full rounded-full', active ? 'bg-brand' : 'bg-white/35')}
                style={{ width }}
              />
            </div>
          ))}
        </div>

        <div className="mt-6 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
          <div aria-hidden className="flex items-center gap-2.5">
            <span className="size-2.5 rounded-full bg-white/25" />
            <span className="h-1.5 w-16 rounded-full bg-white/25" />
          </div>
          <span className="font-mono text-xs text-white/50">Portfolio</span>
        </div>
      </div>
    </div>
  );
}

function MentorPreview() {
  return (
    <div className={DARK_PANEL}>
      <p className="text-xs font-medium text-white/90">AI mentor</p>

      <div className="mt-5 space-y-4">
        <div className="ml-auto max-w-[78%] rounded-xl border border-white/10 bg-white/[0.04] p-4">
          <p className="text-xs leading-relaxed text-white/90">
            I&apos;m stuck on pagination for the feed.
          </p>
          <div aria-hidden className="mt-2.5 h-1 w-3/4 rounded-full bg-white/15" />
        </div>

        <div className="flex items-start gap-3">
          <span
            aria-hidden
            className="mt-1 flex size-7 shrink-0 items-center justify-center rounded-full bg-brand shadow-[0_0_16px_rgba(224,122,75,0.6)]"
          >
            <span className="size-2 rounded-full bg-white" />
          </span>
          <div className="max-w-[78%] rounded-xl border border-white/10 bg-white/[0.04] p-4">
            <p className="text-[11px] font-medium text-brand">Mentor</p>
            <p className="mt-1 text-xs leading-relaxed text-white/90">
              What does the endpoint need to know between requests to return the next page?
            </p>
            <div aria-hidden className="mt-3 h-1 w-1/2 rounded-full bg-white/15" />
          </div>
        </div>
      </div>

      <p className="mt-5 text-[11px] text-white/45">
        Guidance that helps you think, not an answer to copy.
      </p>

      <div className="mt-4 flex items-center justify-between rounded-full border border-white/12 bg-white/[0.03] py-2 pr-2 pl-4">
        <span className="text-xs text-white/70">Ask the mentor...</span>
        <span
          aria-hidden
          className="flex size-6 items-center justify-center rounded-full bg-white text-black"
        >
          <ArrowUp className="size-3.5" />
        </span>
      </div>
    </div>
  );
}

const COMMITS = [
  { message: 'feat: add pagination to activity feed', meta: 'you · 2h ago', hash: 'a3f9c2', active: true },
  { message: 'test: cover empty and last page', meta: 'you · 1h ago', hash: '7be41d', active: true },
  { message: 'fix: handle invalid page param', meta: 'you · 32m ago', hash: 'c90a5e', active: true },
  { message: 'docs: update README', meta: 'you · just now', hash: '1d82f7', active: false },
] as const;

function GitHubWorkflowPreview() {
  return (
    <div className={DARK_PANEL}>
      <p className="text-xs font-medium text-white/90">GitHub</p>
      <span className="mt-3 inline-flex rounded-full border border-brand/50 bg-brand/10 px-2.5 py-0.5 font-mono text-[10px] font-medium text-brand">
        feature/pagination
      </span>

      <ul className="relative mt-4 space-y-4">
        <span aria-hidden className="absolute top-2 bottom-2 left-[3.5px] w-px bg-white/15" />
        {COMMITS.map(({ message, meta, hash, active }) => (
          <li key={hash} className="relative flex items-start justify-between gap-3 pl-5">
            <span
              aria-hidden
              className={cn(
                'absolute top-1.5 left-0 size-2 rounded-full border bg-[#101012]',
                active ? 'border-brand' : 'border-white/35'
              )}
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-white/90">{message}</p>
              <p className="mt-0.5 text-[10px] text-white/45">{meta}</p>
            </div>
            <span className="shrink-0 font-mono text-[10px] text-white/45">{hash}</span>
          </li>
        ))}
      </ul>

      <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.03] p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-white">Pull request</p>
          <span className="rounded-full border border-brand/50 bg-brand/10 px-2.5 py-0.5 text-[10px] font-medium text-brand">
            Open
          </span>
        </div>
        <p className="mt-1.5 font-mono text-[10px] text-white/70">feature/pagination → main</p>
        <div aria-hidden className="mt-3 space-y-1.5">
          <div className="h-1 w-full rounded-full bg-white/15" />
          <div className="h-1 w-1/2 rounded-full bg-white/15" />
        </div>
        <p className="mt-3 text-[10px] text-white/70">
          Branches · Commits · Pull requests · Collaboration
        </p>
      </div>
    </div>
  );
}

const TICKET_CRITERIA = [
  { text: 'Feed returns 10 items per page', done: true },
  { text: 'Next / previous controls update the list', done: true },
  { text: 'Empty and last pages are handled', done: false },
] as const;

const TICKET_CONSTRAINTS = ['No new dependencies', 'Keep response shape', 'Mobile friendly'] as const;

function TicketPreview() {
  return (
    <article aria-label="Example ticket" className={DARK_PANEL}>
      <p className="text-xs font-medium text-white/90">ticket</p>
      <p className="mt-4 font-mono text-[11px] font-semibold text-brand">WS-104</p>
      <p className="mt-1.5 text-xl font-bold tracking-tight text-white">
        Add pagination to the activity feed
      </p>
      <div aria-hidden className="mt-3 space-y-2">
        <div className="h-1.5 w-full rounded-full bg-white/15" />
        <div className="h-1.5 w-3/4 rounded-full bg-white/15" />
      </div>

      <p className="mt-6 text-[11px] font-medium text-white/85">Acceptance criteria</p>
      <ul className="mt-2.5 space-y-2.5">
        {TICKET_CRITERIA.map(({ text, done }) => (
          <li key={text} className="flex items-center gap-2.5 text-xs">
            <span
              aria-hidden
              className={cn(
                'flex size-4 shrink-0 items-center justify-center rounded-[4px]',
                done ? 'bg-brand text-white' : 'border border-white/25'
              )}
            >
              {done && <Check className="size-3 stroke-[3]" />}
            </span>
            <span className={done ? 'text-white/90' : 'text-white/50'}>{text}</span>
          </li>
        ))}
      </ul>

      <p className="mt-5 text-[11px] font-medium text-white/85">Constraints</p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {TICKET_CONSTRAINTS.map((constraint) => (
          <span
            key={constraint}
            className="rounded-full border border-white/12 bg-white/[0.03] px-3 py-1 text-[10px] text-white/75"
          >
            {constraint}
          </span>
        ))}
      </div>

      <p className="mt-6 text-[10px] text-white/45">
        Realistic product request · clear criteria · useful constraints
      </p>
    </article>
  );
}

function CertificatePreview() {
  return (
    <div className="w-full max-w-md rounded-2xl bg-white p-7 text-sm text-[#141415] shadow-2xl sm:p-8">
      <div className="flex items-center justify-between">
        <BrandLogo tone="light" className="h-6" />
        <span className="inline-flex items-center gap-1 rounded-full border border-black/10 px-2.5 py-1 text-xs">
          <BadgeCheck className="size-3.5" aria-hidden />
          Valid
        </span>
      </div>
      <p className="mt-8 text-xs text-black/60">WorkSim Practice Certificate</p>
      <p className="mt-1 font-heading text-4xl">Your name</p>
      <p className="mt-3 text-black/65">
        with your finished tasks, your average score and the concepts you practiced
      </p>
      <p className="mt-8 border-t border-black/10 pt-3 text-xs text-black/60">Example</p>
    </div>
  );
}

interface FeatureRowItem {
  id?: string;
  title: string;
  lead: string;
  text: string;
  pointsTitle?: string;
  points: string[];
  closing?: string;
  picture: ReactNode;
}

const ROWS: FeatureRowItem[] = [
  {
    title: 'Automated Evaluation',
    lead: 'Know exactly where you stand.',
    text: 'Every submission is scored against the same rubric (requirements, code quality, testing, and performance), so feedback stays fair, consistent, and actionable.',
    pointsTitle: 'What every review includes',
    points: [
      'Scores for requirements, code quality, testing, and performance',
      'A clear view of where you met the bar and where you fell short',
      'Specific feedback tied to your pull request',
      'Suggested next steps for each issue',
      'Guidance to shape your resubmission',
    ],
    closing: 'Focus on improving. We handle the review.',
    picture: <AutomatedEvaluationPreview />,
  },
  {
    title: 'AI Mentor Guidance',
    lead: 'Get unstuck without getting the answer.',
    text: 'Ask questions while you work on a ticket and get thoughtful nudges that help you reason through the problem, never a solution to copy.',
    pointsTitle: 'How the mentor helps',
    points: [
      'Clarifies ticket requirements and acceptance criteria',
      'Offers hints that grow from small nudges to deeper guidance',
      'Helps you think through approach and edge cases',
      'Explains concepts when you hit something unfamiliar',
      "Available whenever you're stuck",
    ],
    closing: 'Build the skill, not the dependency.',
    picture: <MentorPreview />,
  },
  {
    title: 'GitHub Workflow',
    lead: 'Practice the workflow teams actually use.',
    text: 'Create branches, make commits, open pull requests, and improve your work through review, all with your own GitHub account.',
    pointsTitle: 'Built on real GitHub habits',
    points: [
      'Connect your GitHub account during setup',
      'Work on a dedicated branch for every ticket',
      'Write commits that tell a clear story',
      'Open a pull request and submit the link to WorkSim',
      'Refine your solution and resubmit after feedback',
    ],
    closing: 'Build the muscle memory before your first job.',
    picture: <GitHubWorkflowPreview />,
  },
  {
    title: 'Real-World Tickets',
    lead: 'Practice on work that looks like work.',
    text: 'Each ticket reads like a real product request, with clear requirements, acceptance criteria, and constraints, so you learn to understand the problem before writing code.',
    pointsTitle: "What's in every ticket",
    points: [
      'A task description and expected outcome',
      'Acceptance criteria to check your work against',
      'Constraints to work within',
      'Project instructions and setup notes',
      'React and Node.js/Express tracks',
    ],
    closing: 'Read the ticket first. Then write the code.',
    picture: <TicketPreview />,
  },
  {
    id: 'credentials', // "About credentials" on the sign-in pages goes here.
    title: 'Certificate',
    lead: 'Show the practice you did.',
    text: CERTIFICATE_TEXT,
    points: [
      'For 10 finished tickets with an average of 70 or more, from any track',
      'A public page that anyone with the link can check',
      'No email address and no code on the public page',
    ],
    picture: <CertificatePreview />,
  },
];

function FeatureTextBlock({ item }: { item: FeatureRowItem }) {
  const { title, lead, text, pointsTitle, points, closing } = item;
  return (
    <div className="max-w-lg">
      <h3 className="text-2xl font-bold tracking-tight sm:text-[1.75rem]">{title}</h3>
      <p className="mt-2 font-medium text-muted-foreground">{lead}</p>
      <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{text}</p>
      {pointsTitle && <p className="mt-7 text-sm font-semibold text-foreground">{pointsTitle}</p>}
      <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
        {points.map((point) => (
          <li key={point} className="flex gap-2.5">
            <Check className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
            <span>{point}</span>
          </li>
        ))}
      </ul>
      {closing && <p className="mt-7 text-sm font-semibold text-foreground">{closing}</p>}
    </div>
  );
}

function StickyStepIndicator({
  activeProgress,
  total,
}: {
  activeProgress: MotionValue<number>;
  total: number;
}) {
  const pillY = useTransform(activeProgress, [0, total - 1], [0, (total - 1) * DOT_PITCH_PX]);

  return (
    <div aria-hidden className="relative flex flex-col items-center justify-center gap-3">
      {Array.from({ length: total }, (_, index) => (
        <span key={index} className="size-1.5 rounded-full bg-foreground/20" />
      ))}
      <motion.span
        style={{ y: pillY }}
        className="absolute -top-[9px] left-0 h-6 w-1.5 rounded-full bg-brand will-change-transform"
      />
    </div>
  );
}

function StickyFeatureText({
  item,
  index,
  activeProgress,
}: {
  item: FeatureRowItem;
  index: number;
  activeProgress: MotionValue<number>;
}) {
  const y = useTransform(
    activeProgress,
    [index - 2, index - 1, index, index + 1, index + 2],
    [
      TEXT_PREVIEW_OFFSET_PX * 1.4,
      TEXT_PREVIEW_OFFSET_PX,
      0,
      -TEXT_PREVIEW_OFFSET_PX,
      -TEXT_PREVIEW_OFFSET_PX * 1.4,
    ]
  );
  const opacity = useTransform(
    activeProgress,
    [index - 1.35, index - 1, index, index + 1, index + 1.35],
    [0, 0.14, 1, 0.14, 0]
  );
  const pointerEvents = useTransform(activeProgress, (value) =>
    Math.abs(value - index) < 0.45 ? 'auto' : 'none'
  );

  return (
    <motion.div
      style={{ y, opacity, pointerEvents }}
      className="absolute inset-x-0 top-1/2 -translate-y-1/2 will-change-transform"
    >
      <FeatureTextBlock item={item} />
    </motion.div>
  );
}

function StickyFeatureCard({
  item,
  index,
  activeProgress,
}: {
  item: FeatureRowItem;
  index: number;
  activeProgress: MotionValue<number>;
}) {
  const y = useTransform(
    activeProgress,
    [index - 1, index, index + 1],
    [CARD_SLIDE_OFFSET_PX, 0, -CARD_SLIDE_OFFSET_PX]
  );
  const opacity = useTransform(activeProgress, [index - 0.65, index, index + 0.65], [0, 1, 0]);
  const pointerEvents = useTransform(activeProgress, (value) =>
    Math.abs(value - index) < 0.45 ? 'auto' : 'none'
  );

  return (
    <motion.div
      style={{ y, opacity, pointerEvents }}
      className="absolute inset-0 flex items-center justify-center p-6 will-change-transform sm:p-10"
    >
      {item.picture}
    </motion.div>
  );
}

const [INDEX_INPUTS, INDEX_OUTPUTS] = buildActiveIndexCurve(ROWS.length, HOLD_HALF_WINDOW);

function StickyFeatureShowcase() {
  const trackRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ['start 64px', 'end end'],
  });
  const activeProgress = useTransform(scrollYProgress, INDEX_INPUTS, INDEX_OUTPUTS);

  return (
    <div
      ref={trackRef}
      className="relative mt-10"
      style={{ height: `${ROWS.length * 100}svh` }}
    >
      {ROWS.map(
        (item, index) =>
          item.id && (
            <div
              key={item.id}
              id={item.id}
              aria-hidden
              className="pointer-events-none absolute left-0 h-px w-px scroll-mt-16"
              style={{ top: `${index * 100}svh` }}
            />
          )
      )}

      <div className="sticky top-16 flex h-[calc(100svh-4rem)] items-center overflow-hidden">
        <div className="mx-auto grid h-full w-full max-w-6xl items-center gap-10 px-6 lg:grid-cols-[1fr_auto_546px]">
          <div className="relative h-full overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_8%,black_92%,transparent)]">
            {ROWS.map((item, index) => (
              <StickyFeatureText
                key={item.title}
                item={item}
                index={index}
                activeProgress={activeProgress}
              />
            ))}
          </div>

          <StickyStepIndicator activeProgress={activeProgress} total={ROWS.length} />

          <div className={RIGHT_BOX_CLASS}>
            {ROWS.map((item, index) => (
              <StickyFeatureCard
                key={item.title}
                item={item}
                index={index}
                activeProgress={activeProgress}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function StaticFeatureList() {
  return (
    <div className="mx-auto mt-14 max-w-6xl space-y-24 px-6 pb-24">
      {ROWS.map((item, index) => (
        <div
          key={item.title}
          id={item.id}
          className="grid scroll-mt-20 items-center gap-8 lg:grid-cols-[1fr_auto_546px] lg:gap-10"
        >
          <FeatureTextBlock item={item} />
          <StaticStepIndicator activeIndex={index} total={ROWS.length} />
          <div className={RIGHT_BOX_CLASS}>{item.picture}</div>
        </div>
      ))}
    </div>
  );
}

export default function FeatureRows() {
  const isDesktop = useMediaQuery(DESKTOP_MEDIA_QUERY);
  const prefersReducedMotion = useMediaQuery(REDUCED_MOTION_MEDIA_QUERY);
  const useStickyShowcase = isDesktop && !prefersReducedMotion;

  return (
    <section
      id="features"
      aria-labelledby="features-heading"
      className="scroll-mt-20 bg-muted dark:bg-transparent"
    >
      <div className="mx-auto max-w-6xl px-6">
        <SectionHeading
          id="features-heading"
          eyebrow={FEATURES.eyebrow}
          title={FEATURES.title}
          text={FEATURES.text}
          align="left"
        />
      </div>
      {useStickyShowcase ? <StickyFeatureShowcase /> : <StaticFeatureList />}
    </section>
  );
}

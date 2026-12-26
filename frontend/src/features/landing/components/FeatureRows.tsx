import type { ReactNode } from 'react';
import { BadgeCheck, Bot, Check } from 'lucide-react';
import { RUBRIC_CATEGORIES } from '@/config/rubric';
import { CERTIFICATE_TEXT, FEATURES, TICKET_PREVIEW } from '@/content/landing';
import SectionHeading from './SectionHeading';

const PANEL = 'w-full max-w-sm rounded-2xl bg-[#111] p-6 text-sm text-white shadow-2xl';

function TicketPreview() {
  const { title, why, concepts, minutes, criteria, checklist } = TICKET_PREVIEW;
  return (
    <article aria-label="Example ticket" className={PANEL}>
      <p className="text-xs text-white/65">React · Level 3 · about {minutes} minutes</p>
      <p className="mt-2 text-lg font-semibold">{title}</p>
      <p className="mt-2 text-white/75">{why}</p>
      <p className="mt-4 flex flex-wrap gap-2 text-xs">
        {concepts.map((concept) => (
          <span key={concept} className="rounded-full border border-white/20 px-2.5 py-1">
            {concept}
          </span>
        ))}
      </p>
      {[
        ['Acceptance criteria', criteria] as const,
        ['Test checklist', checklist] as const,
      ].map(([name, items]) => (
        <div key={name} className="mt-5 border-t border-white/10 pt-4">
          <p className="text-xs font-medium text-white/65">{name}</p>
          <ul className="mt-2 space-y-2">
            {items.map((item) => (
              <li key={item} className="flex gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-[#e88a5e]" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </article>
  );
}

function MentorPreview() {
  return (
    <div className={`${PANEL} space-y-3`}>
      <p className="ml-8 rounded-2xl rounded-br-sm bg-white/10 p-3">
        The badge still shows 0 when the cart is empty. I check the count in the header.
      </p>
      <div className="flex gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#b9552a]">
          <Bot className="size-4" aria-hidden />
        </span>
        <p className="rounded-2xl rounded-tl-sm bg-white/5 p-3">
          Good that you know where the count comes from. What does the ticket say about an empty
          cart? And which component decides if the badge is there?
        </p>
      </div>
      <p className="pt-2 text-xs text-white/65">Example chat</p>
    </div>
  );
}

function ScorePreview() {
  return (
    <div className={PANEL}>
      <p className="text-xs text-white/65">The rubric</p>
      <p className="mt-2 text-4xl font-semibold">100 points</p>
      <dl className="mt-6 space-y-4">
        {RUBRIC_CATEGORIES.map(({ key, label, weightPercent }) => (
          <div key={key} className="flex flex-wrap justify-between">
            <dt>{label}</dt>
            <dd className="text-white/75">{weightPercent}</dd>
            <dd aria-hidden className="mt-1.5 h-1.5 w-full rounded-full bg-white/10">
              <div className="h-full rounded-full bg-[#e07a4b]" style={{ width: `${weightPercent}%` }} />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function CertificatePreview() {
  return (
    <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-sm text-[#141415] shadow-2xl">
      <div className="flex items-center justify-between">
        <img src="/logo.png" alt="" loading="lazy" className="h-9 w-auto -translate-x-1" />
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

const ROWS: { id?: string; title: string; lead: string; text: string; points: string[]; picture: ReactNode }[] = [
  {
    title: 'Realistic tickets',
    lead: 'Know what to build, and why.',
    text: 'Each ticket has a small story, a reason and a clear definition of done. This one comes from our own list.',
    points: [
      'Acceptance criteria and a test checklist',
      'Three levels, from first steps to hard problems',
      'Sometimes one open question, like in real life',
    ],
    picture: <TicketPreview />,
  },
  {
    title: 'AI mentor',
    lead: 'Get unstuck without getting the answer.',
    text: 'The mentor knows your ticket. It asks questions and gives hints, so you find the solution yourself.',
    points: [
      'Hints, not finished code',
      'Answers questions about unclear requirements',
      'Good questions help your communication score',
    ],
    picture: <MentorPreview />,
  },
  {
    title: 'Review and score',
    lead: 'Know exactly where you stand.',
    text: 'Every submission is checked with the same rubric, so the feedback is fair and easy to compare.',
    points: [
      'Feedback about your own pull request',
      'A second try after the first review',
      'Tips for clearer commits and pull requests',
    ],
    picture: <ScorePreview />,
  },
  {
    id: 'credentials', // "About credentials" on the sign-in pages goes here.
    title: 'Certificate',
    lead: 'Show the practice you did.',
    text: CERTIFICATE_TEXT,
    points: [
      'For 5 finished tickets with an average of 60 or more',
      'A public page that anyone with the link can check',
      'No email address and no code on the public page',
    ],
    picture: <CertificatePreview />,
  },
];

export default function FeatureRows() {
  return (
    <section
      id="features"
      aria-labelledby="features-heading"
      className="scroll-mt-20 bg-muted px-6 pb-24 dark:bg-transparent"
    >
      <div className="mx-auto max-w-6xl">
        <SectionHeading
          id="features-heading"
          eyebrow={FEATURES.eyebrow}
          title={FEATURES.title}
          text={FEATURES.text}
          align="left"
        />
        <div className="mt-14 space-y-20">
          {ROWS.map(({ id, title, lead, text, points, picture }) => (
            <div key={title} id={id} className="grid scroll-mt-20 items-center gap-10 lg:grid-cols-2">
              <div>
                <h3 className="text-2xl font-semibold tracking-tight">{title}</h3>
                <p className="mt-2 font-medium text-muted-foreground">{lead}</p>
                <p className="mt-4 max-w-md text-sm leading-relaxed text-muted-foreground">{text}</p>
                <ul className="mt-6 space-y-3 text-sm">
                  {points.map((point) => (
                    <li key={point} className="flex gap-2.5">
                      <Check className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex min-h-96 items-center justify-center rounded-xl bg-[linear-gradient(135deg,#e2a583,#c98f7a_45%,#8f8f9c)] p-5 sm:p-10 dark:bg-[linear-gradient(135deg,#7a4128,#4b2f28_45%,#2a2a30)]">
                {picture}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

import { Link } from 'react-router-dom';
import { Progress } from '@/components/ui/progress';
import { ROUTES } from '@/constants';
import type { Communication } from '@/types';

const MAX_TIPS = 3;

const parts: { key: keyof Omit<Communication, 'tips'>; label: string }[] = [
  { key: 'mentorQuestions', label: 'Questions to the mentor' },
  { key: 'prAndCommits', label: 'Pull request and commits' },
  { key: 'responseToFeedback', label: 'Answer to the feedback' },
];

/** How the user wrote and asked, not how the code is (FR-88). The tips are plain text. */
export default function CommunicationPanel({
  communication,
}: {
  communication: Communication;
}): React.JSX.Element {
  const tips = communication.tips.slice(0, MAX_TIPS);

  return (
    <section
      aria-label="Communication"
      className="flex flex-col gap-5 rounded-xl border border-border p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold">Communication</h3>
        <Link
          to={ROUTES.COMMUNICATION_GUIDE}
          className="text-xs font-medium underline underline-offset-4"
        >
          How to communicate at work
        </Link>
      </div>
      <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-3">
        {parts.map(({ key, label }) => {
          const value = communication[key];
          return (
            <div key={key} className="flex flex-col gap-2 text-sm">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="flex flex-col gap-2">
                {value === null ? (
                  <span className="text-xs leading-relaxed text-muted-foreground">
                    We check this after your second submission.
                  </span>
                ) : (
                  <>
                    <span className="font-medium">{value} / 100</span>
                    <Progress label={label} value={value} />
                  </>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
      {tips.length > 0 && (
        <div>
          <h4 className="mb-2 text-sm font-medium">Tips</h4>
          <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-muted-foreground">
            {tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

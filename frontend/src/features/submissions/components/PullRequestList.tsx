import { GitPullRequest } from 'lucide-react';
import { formatDate } from '@/lib/format';
import type { SubmissionListItem } from '@/types';

export default function PullRequestList({
  items,
}: {
  items: SubmissionListItem[];
}): React.JSX.Element {
  return (
    <ul className="flex flex-col gap-4">
      {items.map((item) => (
        <li key={item.id} className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
          >
            <GitPullRequest className="size-3.5" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <a
              href={item.prUrl}
              target="_blank"
              rel="noreferrer"
              className="text-[13px] leading-snug font-medium text-pretty hover:underline"
            >
              PR #{item.prNumber} · {item.ticket.title}
            </a>
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="font-mono">{item.headSha.slice(0, 7)}</span>
              <span aria-hidden="true">·</span>
              <span>{formatDate(item.submittedAt)}</span>
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

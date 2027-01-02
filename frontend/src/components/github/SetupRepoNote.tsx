import { useId } from 'react';
import { ExternalLink } from '@/components/common/ExternalLink';
import { SETUP_REPO_NOTE } from '@/content/onboarding';
import { buildRepoUrl } from '@/lib/github';

export interface SetupRepoNoteProps {
  /** The repository to link to. Without it the note shows the advice and no link. */
  repoFullName?: string | null;
}

/** Tells the learner their starter repository is a real codebase worth reading first. */
export default function SetupRepoNote({ repoFullName }: SetupRepoNoteProps): React.JSX.Element {
  const titleId = useId();
  const repoUrl = repoFullName ? buildRepoUrl(repoFullName) : null;

  return (
    <section
      aria-labelledby={titleId}
      className="w-full rounded-xl border border-brand/40 bg-brand-soft p-5 text-left"
    >
      <h3 id={titleId} className="text-sm font-semibold text-foreground">
        {SETUP_REPO_NOTE.title}
      </h3>
      {SETUP_REPO_NOTE.lines.map((line) => (
        <p key={line} className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {line}
        </p>
      ))}
      {repoUrl && (
        <p className="mt-3 text-sm">
          <ExternalLink href={repoUrl} className="font-medium underline underline-offset-4">
            {SETUP_REPO_NOTE.linkLabel}
          </ExternalLink>
        </p>
      )}
    </section>
  );
}

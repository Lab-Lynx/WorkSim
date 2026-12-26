/* eslint-disable react-refresh/only-export-components */
import { CopyButton } from '@/components/common/CopyButton';
import { ExternalLink } from '@/components/common/ExternalLink';
import ExplainerPopover from '@/features/explainers/components/ExplainerPopover';
import { buildBranchUrl, buildRepoUrl, shellQuote } from '@/lib/github';

export interface BranchInstructionsProps {
	repoFullName: string;
	branchName: string;
}

export { shellQuote };

export default function BranchInstructions({
	repoFullName,
	branchName,
}: BranchInstructionsProps): React.JSX.Element {
	const repoUrl = buildRepoUrl(repoFullName);
	const branchUrl = buildBranchUrl(repoFullName, branchName);
	const commands = [
		{ label: 'Copy git fetch command', text: 'git fetch origin' },
		{ label: 'Copy git checkout command', text: `git checkout ${shellQuote(branchName)}` },
	];

	return (
		<section aria-label="Branch instructions" className="space-y-3">
			<div className="flex items-center gap-1">
				<h2 className="text-xs font-semibold tracking-wide uppercase">Branch instructions</h2>
				<ExplainerPopover topic="branch" />
			</div>
			<div className="space-y-1.5 text-sm break-words text-muted-foreground [&_a]:font-mono [&_a]:text-xs [&_a]:text-foreground">
				<p>
					Repository: {repoUrl ? <ExternalLink href={repoUrl}>{repoFullName}</ExternalLink> : <span>{repoFullName}</span>}
				</p>
				<p>
					Branch: {branchUrl ? <ExternalLink href={branchUrl}>{branchName}</ExternalLink> : <span>{branchName}</span>}
				</p>
			</div>
			<ul className="space-y-2">
				{commands.map((command) => (
					<li key={command.label} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted p-2">
						<code className="min-w-0 break-all px-1.5 text-xs">{command.text}</code>
						<CopyButton text={command.text} label={command.label} />
					</li>
				))}
			</ul>
		</section>
	);
}

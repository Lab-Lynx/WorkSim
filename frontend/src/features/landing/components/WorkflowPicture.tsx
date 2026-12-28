import { GitPullRequest, MousePointerClick, Search, Tag } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { WORKFLOW } from '@/content/landing';

export type PictureName = (typeof WORKFLOW.steps)[number]['picture'];

const CODE = [
  ['export function ', 'CartBadge', '() {'],
  ['  const { count } = ', 'useCart', '();'],
  ['  if (count === 0) return ', 'null', ';'],
  ['  return <Badge>', '{count}', '</Badge>;'],
  ['}', '', ''],
];

function CodeWindow({ file, className }: { file: string; className?: string }) {
  return (
    <div className={cn('w-full overflow-hidden rounded-xl bg-[#121214] text-left shadow-xl', className)}>
      <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-2.5">
        {['bg-[#ff5f57]', 'bg-[#febc2e]', 'bg-[#28c840]'].map((color) => (
          <span key={color} className={`size-2 rounded-full ${color}`} />
        ))}
        <span className="ml-3 font-mono text-[11px] text-white/60">{file}</span>
      </div>
      <pre className="overflow-hidden p-4 font-mono text-[11px] leading-6 text-white/70">
        {CODE.map(([before, name, after], line) => (
          <span key={line} className="block">
            <span className="mr-4 text-white/25">{line + 1}</span>
            {before}
            <span className="text-[#e88a5e]">{name}</span>
            {after}
          </span>
        ))}
      </pre>
    </div>
  );
}

const Line = ({ className }: { className?: string }) => (
  <span className={cn('block h-2 rounded-full bg-foreground/10', className)} />
);

const PICTURES: Record<PictureName, () => React.JSX.Element> = {
  editor: () => (
    <div className="flex w-full overflow-hidden rounded-xl bg-[#121214] shadow-xl">
      <div className="w-1/3 space-y-3 border-r border-white/10 p-4 font-mono text-[11px] text-white/60">
        <p className="text-white/85">worksim-react</p>
        <p>src</p>
        <p className="pl-3">components</p>
        <p className="pl-3">pages</p>
        <p>tests</p>
        <p>README.md</p>
      </div>
      <pre className="min-w-0 flex-1 overflow-hidden p-4 font-mono text-[11px] leading-6 text-white/70">
        {'$ git clone worksim-react\n$ npm install\n$ npm test\n'}
        <span className="text-[#e88a5e]">Ready for your first ticket</span>
      </pre>
    </div>
  ),
  tickets: () => (
    <div className="relative w-full max-w-xs space-y-3">
      {[0, 1, 2].map((row) => (
        <div
          key={row}
          className={cn(
            'flex items-center gap-3 rounded-xl border border-border/60 bg-card p-3 shadow-sm',
            row < 2 && 'opacity-60'
          )}
        >
          <span className="flex size-9 items-center justify-center rounded-lg bg-muted">
            <Tag className="size-4 text-muted-foreground" />
          </span>
          <span className="flex-1 space-y-2">
            <Line className="w-2/3" />
            <Line className="w-full" />
          </span>
        </div>
      ))}
      <MousePointerClick className="absolute -right-1 -bottom-2 size-6 text-brand" />
    </div>
  ),
  code: () => <CodeWindow file="cart-badge.tsx" className="max-w-sm" />,
  'pull-request': () => (
    <div className="w-full max-w-xs rounded-xl bg-card p-5 text-left text-xs shadow-lg">
      <div className="flex items-start justify-between">
        <span>
          <span className="block text-sm font-semibold">Pull request</span>
          <span className="font-mono text-muted-foreground">ticket/shared-cart → main</span>
        </span>
        <span className="rounded-full border border-border px-2 py-0.5 text-[#2f7d46] dark:text-[#5fbf7d]">
          Open
        </span>
      </div>
      <Line className="mt-5" />
      <Line className="mt-2 w-3/4" />
      <span className="mt-5 flex h-9 items-center justify-center gap-2 rounded-lg bg-[#2f7d46] font-medium text-white">
        <GitPullRequest className="size-3.5" />
        New pull request
      </span>
    </div>
  ),
  review: () => (
    <div className="relative w-full max-w-sm">
      <CodeWindow file="cart-badge.tsx" />
      <span className="absolute top-1/2 left-1/3 flex size-16 items-center justify-center rounded-full border-4 border-white/85 bg-white/10 backdrop-blur-[1px]">
        <Search className="size-6 text-white" />
      </span>
    </div>
  ),
  result: () => {
    const Paper = ({ blurred = false }: { blurred?: boolean }) => (
      <div className="relative h-48 w-38 rounded-[4px] border border-black/[0.08] bg-white p-3.5 shadow-[0_2px_12px_rgba(0,0,0,0.04)] dark:border-white/10 dark:bg-card">
        <div className="flex items-center gap-2.5">
          <span className="size-7 shrink-0 rounded-[4px] bg-[#e5e5e7] dark:bg-foreground/15" />
          <span className="flex-1 space-y-1.5">
            <span className="block h-2 w-full rounded-full bg-[#e3e3e6] dark:bg-foreground/15" />
            <span className="block h-2 w-3/4 rounded-full bg-[#e3e3e6] dark:bg-foreground/15" />
          </span>
        </div>
        <div className="mt-3 space-y-1.5">
          {['w-full', 'w-[86%]', 'w-full', 'w-full', 'w-[82%]', 'w-full', 'w-[88%]', 'w-[72%]', 'w-[54%]'].map(
            (width, row) => (
              <span
                key={row}
                className={cn(
                  'block h-1.5 rounded-full bg-[#e6e6e9] dark:bg-foreground/12',
                  width
                )}
              />
            )
          )}
        </div>
        <svg
          viewBox="0 0 42 28"
          fill="none"
          className={cn(
            'absolute right-2.5 bottom-2 h-6 w-8 text-[#4b4b50] dark:text-foreground/75',
            blurred && 'opacity-70'
          )}
          aria-hidden
        >
          <path
            d="M3 20C9 17 17 8 19 4C20 11 16 20 14 25C18 19 25 11 33 8C27 14 21 17 11 18"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    );

    const CornerBrackets = ({ subtle = false }: { subtle?: boolean }) => (
      <>
        {[
          '-top-1.5 -left-1.5 border-t border-l',
          '-top-1.5 -right-1.5 border-t border-r',
          '-bottom-1.5 -left-1.5 border-b border-l',
          '-bottom-1.5 -right-1.5 border-b border-r',
        ].map((pos) => (
          <span
            key={pos}
            className={cn(
              'pointer-events-none absolute size-2.5',
              subtle
                ? 'border-foreground/25'
                : 'border-foreground/85 dark:border-white/85',
              pos
            )}
          />
        ))}
      </>
    );

    return (
      <div className="relative flex h-52 w-full max-w-[340px] items-center justify-center">
        {/* Left blurred paper */}
        <div className="pointer-events-none absolute -translate-x-28 -rotate-[9deg] scale-[0.9] opacity-65 blur-[2px]">
          <div className="relative">
            <CornerBrackets subtle />
            <Paper blurred />
          </div>
        </div>

        {/* Right blurred paper */}
        <div className="pointer-events-none absolute translate-x-28 rotate-[9deg] scale-[0.9] opacity-65 blur-[2px]">
          <div className="relative">
            <CornerBrackets subtle />
            <Paper blurred />
          </div>
        </div>

        {/* Center sharp paper with corner brackets and orange scan bar */}
        <div className="relative z-10">
          <CornerBrackets />
          <Paper />
          <span className="pointer-events-none absolute top-7 -left-2 -right-2 h-[7px] rounded-full bg-[#f16322] shadow-[0_6px_14px_rgba(241,99,34,0.5)]" />
        </div>
      </div>
    );
  },
};

/** Small drawings for the six steps. They repeat the text, so screen readers skip them. */
export default function WorkflowPicture({
  name,
  wide = false,
}: {
  name: PictureName;
  wide?: boolean;
}) {
  const Picture = PICTURES[name];
  return (
    <div
      aria-hidden
      className={cn(
        'flex h-64 items-center justify-center overflow-hidden bg-muted/50 p-6 sm:h-72 sm:p-8',
        wide && 'md:h-full md:min-h-72'
      )}
    >
      <Picture />
    </div>
  );
}

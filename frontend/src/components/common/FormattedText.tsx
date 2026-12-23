import { Fragment, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** `code` and **bold**. Everything else stays text, so HTML from the AI is never run. */
function inline(text: string): ReactNode[] {
  return text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/).map((part, index) => {
    if (part.length > 2 && part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={index} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em] break-words">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={index} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <Fragment key={index}>{part}</Fragment>;
  });
}

const BULLET = /^\s*[-*•]\s+/;
const HEADING = /^#{1,6}\s+/;

interface Block {
  type: 'bullets' | 'heading' | 'text';
  lines: string[];
}

/** Lines of the same type belong together. An empty line starts a new block. */
function toBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  let current: Block | null = null;
  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === '') {
      current = null;
      continue;
    }
    const type = BULLET.test(line) ? 'bullets' : HEADING.test(line) ? 'heading' : 'text';
    if (!current || current.type !== type || type === 'heading') {
      current = { type, lines: [] };
      blocks.push(current);
    }
    current.lines.push(line.replace(type === 'bullets' ? BULLET : HEADING, ''));
  }
  return blocks;
}

/**
 * Shows text from the AI (feedback and mentor answers) with the small part of Markdown that it
 * uses: paragraphs, bullets, headings, bold and code.
 */
export default function FormattedText({
  text,
  className,
}: {
  text: string;
  className?: string;
}): React.JSX.Element {
  return (
    <div className={cn('flex flex-col gap-3 text-sm leading-relaxed break-words', className)}>
      {toBlocks(text).map(({ type, lines }, index) => {
        if (type === 'bullets') {
          return (
            <ul key={index} className="list-disc space-y-1 pl-5">
              {lines.map((line, item) => (
                <li key={item}>{inline(line)}</li>
              ))}
            </ul>
          );
        }
        return (
          <p
            key={index}
            className={type === 'heading' ? 'font-semibold text-foreground' : 'whitespace-pre-line'}
          >
            {inline(lines.join('\n'))}
          </p>
        );
      })}
    </div>
  );
}

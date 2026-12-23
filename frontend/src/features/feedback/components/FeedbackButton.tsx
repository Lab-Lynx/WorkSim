import { useState } from 'react';
import { MessageSquareText } from 'lucide-react';
import { cn } from '@/lib/utils';
import FeedbackDialog from './FeedbackDialog';

export interface FeedbackButtonProps {
  /** Only the icon, for the narrow menu. */
  collapsed?: boolean;
}

export default function FeedbackButton({ collapsed = false }: FeedbackButtonProps): React.JSX.Element {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={cn(
          'group flex w-full items-center rounded-full py-2 text-sm text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
          collapsed ? 'justify-center px-0' : 'gap-3 px-3'
        )}
      >
        <MessageSquareText
          className="size-4 shrink-0 transition-transform duration-300 group-hover:-rotate-12"
          aria-hidden="true"
        />
        <span className={cn(collapsed && 'sr-only')}>Send feedback</span>
      </button>
      {isOpen && <FeedbackDialog onClose={() => setIsOpen(false)} />}
    </>
  );
}

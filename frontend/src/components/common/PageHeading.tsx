import * as React from 'react';
import { cn } from '@/lib/utils';

export interface PageHeadingProps extends React.ComponentProps<'h1'> {
  /** One line under the title. */
  description?: React.ReactNode;
}

/** The big serif title of a page. It takes the focus after a page change, so it needs tabIndex. */
export default function PageHeading({
  description,
  className,
  children,
  ...props
}: PageHeadingProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1.5">
      <h1
        tabIndex={-1}
        className={cn(
          'font-heading text-3xl leading-tight font-normal tracking-[-0.025em] text-balance text-foreground outline-none md:text-[39px]',
          className
        )}
        {...props}
      >
        {children}
      </h1>
      {description && <p className="max-w-2xl text-sm text-muted-foreground">{description}</p>}
    </div>
  );
}

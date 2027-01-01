import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import SubmitButton, { type SubmitButtonProps } from '@/components/common/SubmitButton';
import { cn } from '@/lib/utils';

/** The parts that every page around the login shares. */
export function AuthHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-6">
      <h1
        tabIndex={-1}
        className="text-[1.75rem] font-bold tracking-tight text-foreground outline-none"
      >
        {title}
      </h1>
      {children && <p className="mt-1.5 text-sm text-muted-foreground">{children}</p>}
    </div>
  );
}

const PRIMARY =
  'h-11 w-full rounded-xl bg-brand-strong text-sm font-medium text-white hover:bg-brand-strong/90 focus-visible:ring-2 focus-visible:ring-ring';

export function AuthSubmitButton({ className, ...props }: SubmitButtonProps) {
  return <SubmitButton {...props} className={cn(PRIMARY, className)} />;
}

export function AuthPrimaryLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className={cn(PRIMARY, 'flex items-center justify-center text-sm font-medium outline-none')}
    >
      {children}
    </Link>
  );
}

export function AuthSwitch({
  text,
  to,
  children,
}: {
  text?: string;
  to: string;
  children: ReactNode;
}) {
  return (
    <p className="mt-6 text-center text-[13px] text-muted-foreground">
      {text}{' '}
      <Link
        to={to}
        className="font-semibold text-foreground underline underline-offset-4 hover:text-foreground/80"
      >
        {children}
      </Link>
    </p>
  );
}

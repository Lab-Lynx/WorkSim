import React from 'react';
import { Link, Outlet } from 'react-router-dom';
import {
  ArrowUpRight,
  BookOpen,
  CircleArrowUp,
  House,
  Map,
  User,
} from 'lucide-react';
import { useFocusPageHeading } from '@/hooks/useFocusPageHeading';
import { ROUTES } from '@/constants';

interface AuthLayoutProps {
  children?: React.ReactNode;
}

const resourceLinks = [
  {
    title: 'See how WorkSim works',
    description: 'Walk through tickets, PRs, and reviews.',
    href: `${ROUTES.HOME}#how-it-works`,
    Icon: BookOpen,
  },
  {
    title: 'View pricing plans',
    description: 'Choose the track that fits your practice.',
    href: `${ROUTES.HOME}#pricing`,
    Icon: Map,
  },
  {
    title: 'Explore the features',
    description: 'Mentor guidance, evaluation, and profiles.',
    href: `${ROUTES.HOME}#features`,
    Icon: CircleArrowUp,
  },
  {
    title: 'About credentials',
    description: 'Understand what practice experience means.',
    href: `${ROUTES.HOME}#credentials`,
    Icon: User,
  },
] as const;

export function AuthLayout({ children }: AuthLayoutProps) {
  useFocusPageHeading();

  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-background px-4 py-6">
      <div className="flex w-full max-w-md overflow-hidden rounded-[20px] border border-border/80 bg-card shadow-[0_12px_40px_rgba(0,0,0,0.08)] animate-in fade-in zoom-in-95 duration-500 md:min-h-[640px] md:max-w-[920px]">
        <div className="flex w-full flex-col justify-between p-7 sm:p-10 md:w-1/2 md:px-12 md:py-10">
          <div className="mb-6 flex items-center justify-between gap-4">
            <img
              src="/logo.png"
              alt="WorkSim"
              className="-ml-1 h-10 w-auto object-contain dark:invert"
            />
            <Link
              to={ROUTES.HOME}
              className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground md:hidden"
            >
              <House className="size-4" aria-hidden />
              Back to home
            </Link>
          </div>

          <div className="my-auto flex flex-col justify-center py-4 [&_input:not([type=checkbox])]:h-11 [&_input:not([type=checkbox])]:rounded-lg [&_input:not([type=checkbox])]:border-border/80 [&_input:not([type=checkbox])]:bg-muted/70">
            {children ?? <Outlet />}
          </div>

          <p className="mt-4 text-center text-[11px] text-muted-foreground/70">
            Real tickets. Real practice.
          </p>
        </div>

        <div className="relative hidden w-1/2 flex-col items-center justify-between overflow-hidden bg-neutral-950 p-8 text-white md:flex">
          <img
            src="/auth-bg.png"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 size-full object-cover select-none"
          />

          <nav
            aria-label="Helpful links"
            className="relative z-10 mt-4 flex h-[300px] w-[332px] max-w-full flex-col justify-center rounded-2xl border border-white/15 bg-white/[0.06] px-5 py-2 shadow-[0_8px_32px_rgba(0,0,0,0.35)] backdrop-blur-xl"
          >
            <ul className="flex h-full flex-col justify-between divide-y divide-white/[0.08]">
              {resourceLinks.map(({ title, description, href, Icon }) => (
                <li key={title} className="flex flex-1 items-center">
                  <a href={href} className="group flex w-full items-center gap-3 py-2">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-white/85">
                      <Icon className="size-3.5" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold text-white">
                        {title}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-white/65">
                        {description}
                      </span>
                    </span>
                    <ArrowUpRight
                      className="size-3.5 shrink-0 text-white/55 transition-colors group-hover:text-white"
                      aria-hidden
                    />
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <Link
            to={ROUTES.HOME}
            className="relative z-10 inline-flex items-center gap-2 self-end rounded-full border border-white/15 bg-black/25 px-4 py-2 text-xs font-medium text-white backdrop-blur-md transition-colors hover:bg-black/40"
          >
            <House className="size-3.5" aria-hidden />
            Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}

export default AuthLayout;

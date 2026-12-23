import React from 'react';
import { Link, Outlet } from 'react-router-dom';
import {
  ArrowUpRight,
  BookOpen,
  CircleArrowUp,
  House,
  Map,
  Users,
} from 'lucide-react';
import { useFocusPageHeading } from '@/hooks/useFocusPageHeading';
import { ROUTES } from '@/constants';

interface AuthLayoutProps {
  children?: React.ReactNode;
}

/** Dark at the top, orange at the bottom, with thin vertical lines like a curtain. */
const PANEL_BACKGROUND = [
  'linear-gradient(to bottom, #050505 38%, rgb(5 5 5 / 0.55) 60%, transparent 92%)',
  'repeating-linear-gradient(90deg, rgb(0 0 0 / 0.45) 0 1px, transparent 3px 17px, rgb(0 0 0 / 0.3) 19px, transparent 24px 41px)',
  'radial-gradient(60% 45% at 78% 72%, #f5b45c, transparent)',
  'linear-gradient(to bottom, #7a2f12, #e8652b)',
].join(', ');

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
    Icon: Users,
  },
] as const;

export function AuthLayout({ children }: AuthLayoutProps) {
  useFocusPageHeading();

  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-background px-4 py-6">
      <div className="flex w-full max-w-md overflow-hidden rounded-2xl border border-border bg-card shadow-[0_12px_40px_rgba(0,0,0,0.08)] animate-in fade-in zoom-in-95 duration-500 md:min-h-[620px] md:max-w-4xl">
        <div className="flex w-full flex-col p-6 sm:p-8 md:w-1/2 md:p-10">
          <div className="mb-8 flex items-center justify-between gap-4">
            <img
              src="/logo.png"
              alt="WorkSim"
              className="-ml-1 h-11 w-auto object-contain dark:invert"
            />
            <Link
              to={ROUTES.HOME}
              className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground md:hidden"
            >
              <House className="size-4" aria-hidden />
              Back to home
            </Link>
          </div>

          <div className="flex flex-1 flex-col justify-center [&_input:not([type=checkbox])]:h-11 [&_input:not([type=checkbox])]:bg-muted">
            {children ?? <Outlet />}
          </div>

          <p className="mt-8 text-center text-xs text-muted-foreground">
            Real tickets. Real practice.
          </p>
        </div>

        <div
          className="relative hidden w-1/2 flex-col justify-between bg-neutral-950 p-8 text-white md:flex"
          style={{ backgroundImage: PANEL_BACKGROUND }}
        >
          <nav
            aria-label="Helpful links"
            className="mt-6 rounded-2xl bg-neutral-900/85 px-4 py-1 backdrop-blur"
          >
            <ul className="divide-y divide-white/10">
              {resourceLinks.map(({ title, description, href, Icon }) => (
                <li key={title}>
                  <a href={href} className="group flex items-center gap-3.5 py-4">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-black/50 text-white/80">
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-white">{title}</span>
                      <span className="mt-0.5 block text-xs text-white/65">{description}</span>
                    </span>
                    <ArrowUpRight
                      className="size-4 shrink-0 text-white/50 transition-colors group-hover:text-white"
                      aria-hidden
                    />
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <Link
            to={ROUTES.HOME}
            className="flex items-center gap-2 self-end rounded-full bg-neutral-950/70 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-neutral-950"
          >
            <House className="size-4" aria-hidden />
            Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}

export default AuthLayout;

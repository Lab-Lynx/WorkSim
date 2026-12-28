import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Menu,
  LogOut,
  LayoutGrid,
  PanelLeftClose,
  PanelLeftOpen,
  Tag,
  Settings,
  ShieldCheck,
  GitBranch,
  CreditCard,
  Award,
  BadgeCheck,
  Briefcase,
  Layers2,
  X,
  type LucideIcon,
} from 'lucide-react';

import { useFocusPageHeading } from '@/hooks/useFocusPageHeading';
import { useCurrentTicket } from '@/hooks/tickets/useCurrentTicket';
import { useMe } from '@/hooks/auth/useMe';
import { useLogout } from '@/hooks/auth/useLogout';
import { EmailVerificationBanner } from '@/components/layout/EmailVerificationBanner';
import { SubscriptionBanner } from '@/features/layout/components/SubscriptionBanner';
import FeedbackButton from '@/features/feedback/components/FeedbackButton';
import ThemeToggle from '@/components/common/ThemeToggle';
import { ROUTES } from '@/constants';
import { cn } from '@/lib/utils';

interface AppLayoutProps {
  children: React.ReactNode;
}

const pageHeaders: { path: string; label: string; icon: LucideIcon }[] = [
  { path: ROUTES.DASHBOARD, label: 'Dashboard', icon: LayoutGrid },
  { path: ROUTES.BILLING, label: 'Billing', icon: CreditCard },
  { path: ROUTES.GITHUB, label: 'GitHub', icon: GitBranch },
  { path: ROUTES.PROFILE, label: 'Experience Profile', icon: Award },
  { path: ROUTES.SUBMISSIONS, label: 'Submissions', icon: Layers2 },
  { path: ROUTES.CERTIFICATE, label: 'Certificate', icon: BadgeCheck },
  { path: ROUTES.SETTINGS, label: 'Settings', icon: Settings },
  { path: ROUTES.ADMIN, label: 'Admin', icon: ShieldCheck },
  { path: '/tickets', label: 'Current Ticket', icon: Tag },
];

export default function AppLayout({ children }: AppLayoutProps) {
  useFocusPageHeading();

  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const {
    data: currentTicket,
  } = useCurrentTicket();
  const { data: user } = useMe();
  const { mutate: logout, isPending: isLoggingOut } = useLogout();

  const closeMobileMenu = () => setMobileOpen(false);

  const handleLogout = () => {
    if (isLoggingOut) return;
    setLogoutError(null);

    logout(undefined, {
      onError: (error: unknown) => {
        const status =
          typeof error === 'object' && error !== null && 'status' in error
            ? (error as { status?: number }).status
            : undefined;

        if (status !== 401) {
          setLogoutError("Couldn't log out. Try again.");
        }
      },
    });
  };

  const ticketPathMatch = location.pathname.match(/^\/tickets\/([^/]+)/);
  const ticketIdFromPath = ticketPathMatch?.[1];
  const activeTicketId =
    currentTicket?.id ?? (ticketIdFromPath !== 'current' ? ticketIdFromPath : undefined);

  const navItems = [
    { label: 'Dashboard', to: ROUTES.DASHBOARD, icon: LayoutGrid },
    {
      label: 'Current Ticket',
      to: `/tickets/${activeTicketId ?? 'current'}`,
      icon: Tag,
      ticketNav: true as const,
    },
    { label: 'Submissions', to: ROUTES.SUBMISSIONS, icon: Layers2 },
    { label: 'Experience Profile', to: ROUTES.PROFILE, icon: Award },
    { label: 'Certificate', to: ROUTES.CERTIFICATE, icon: BadgeCheck },
    { label: 'GitHub', to: ROUTES.GITHUB, icon: GitBranch },
    { label: 'Billing', to: ROUTES.BILLING, icon: CreditCard },
    ...(user?.role === 'admin' ? [{ label: 'Admin', to: ROUTES.ADMIN, icon: ShieldCheck }] : []),
  ];

  const { label: pageLabel, icon: PageIcon } = pageHeaders.find(
    ({ path }) => location.pathname === path || location.pathname.startsWith(`${path}/`)
  ) ?? { label: 'Workspace', icon: Briefcase };

  const navLinkClass = ({ isActive }: { isActive: boolean }, collapsed = false) =>
    cn(
      'flex items-center gap-3 rounded-full px-3 py-2 text-sm transition-colors duration-200 ease-out',
      isActive
        ? 'bg-sidebar-primary font-medium text-sidebar-primary-foreground shadow-sm'
        : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
      collapsed && 'justify-center px-0',
    );

  const renderWorkspaceNav = (collapsed = false) => (
    <nav className="space-y-1" aria-label="Main navigation">
      <p
        className={cn(
          'mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground',
          collapsed && 'sr-only',
        )}
      >
        Workspace
      </p>
      {navItems.map((item) => (
        <NavLink
          key={item.label}
          to={item.to}
          end={item.label === 'Dashboard'}
          onClick={closeMobileMenu}
          className={({ isActive }) =>
            cn(
              navLinkClass(
                {
                  isActive: item.ticketNav
                    ? location.pathname.startsWith('/tickets/')
                    : isActive,
                },
                collapsed,
              ),
              'group'
            )
          }
        >
          <item.icon className="size-4 shrink-0 transition-transform duration-300 group-hover:-rotate-12" />
          <span className={cn(collapsed && 'sr-only')}>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );

  const renderAccountFooter = (collapsed = false) => (
    <div className="space-y-1">
      <p
        className={cn(
          'mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground',
          collapsed && 'sr-only',
        )}
      >
        Account
      </p>
      <NavLink
        to={ROUTES.SETTINGS}
        onClick={closeMobileMenu}
        className={(args) => cn(navLinkClass(args, collapsed), 'group')}
      >
        <Settings className="size-4 shrink-0 transition-transform duration-300 group-hover:-rotate-12" />
        <span className={cn(collapsed && 'sr-only')}>Settings</span>
      </NavLink>
      <ThemeToggle collapsed={collapsed} />
      <FeedbackButton collapsed={collapsed} />
      <button
        type="button"
        className={cn(
          'group flex w-full items-center rounded-full py-2 text-sm text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-destructive',
          collapsed ? 'justify-center px-0' : 'justify-start gap-3 px-3',
        )}
        onClick={handleLogout}
        disabled={isLoggingOut}
        aria-label="Log out"
      >
        <LogOut className="size-4 shrink-0 transition-transform duration-300 group-hover:-rotate-12" />
        {!collapsed && (isLoggingOut ? 'Logging out...' : 'Log out')}
      </button>
    </div>
  );

  return (
    <div className="flex h-svh flex-col overflow-hidden overscroll-none bg-sidebar text-foreground">
      <div className="pointer-events-none fixed inset-x-4 top-4 z-50 flex flex-col gap-2 sm:left-auto sm:w-96">
        <EmailVerificationBanner />
        <SubscriptionBanner />
      </div>

      {logoutError && (
        <div role="alert" className="shrink-0 bg-destructive/15 p-3 text-center text-sm text-destructive">
          {logoutError}
        </div>
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <aside
          className={cn(
            'hidden min-h-0 shrink-0 flex-col overflow-hidden py-4 text-sidebar-foreground transition-[width] duration-300 ease-out md:flex animate-in fade-in duration-700',
            sidebarCollapsed ? 'w-16 px-2' : 'w-64 px-3',
          )}
        >
          <div
            className={cn(
              'mb-6 flex shrink-0 items-center gap-2 px-2 py-1',
              sidebarCollapsed ? 'flex-col justify-center' : 'justify-between',
            )}
          >
            <div className="flex min-w-0 items-center">
              {sidebarCollapsed ? (
                <img
                  src="/icon.png"
                  alt="WorkSim"
                  className="size-9 object-contain dark:invert"
                />
              ) : (
                <img
                  src="/logo.png"
                  alt="WorkSim"
                  className="h-10 w-auto object-contain object-left dark:invert"
                />
              )}
            </div>
            <button
              type="button"
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="size-4" />
              ) : (
                <PanelLeftClose className="size-4" />
              )}
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto scrollbar-transparent">
            {renderWorkspaceNav(sidebarCollapsed)}
          </div>

          <div className="mt-auto shrink-0 pt-4">{renderAccountFooter(sidebarCollapsed)}</div>
        </aside>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden p-3 md:p-4">
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[20px] bg-card shadow-[6px_4px_35px_0_rgb(0_0_0/0.03)] ring-1 ring-border/50 animate-in fade-in duration-500">
            <header className="z-10 flex h-16 shrink-0 items-center gap-3 bg-card px-4 md:px-9">
              <button
                type="button"
                onClick={() => setMobileOpen(!mobileOpen)}
                className="inline-flex size-8 items-center justify-center rounded-full border border-border transition-colors duration-200 md:hidden"
                aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              >
                {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
              </button>
              <span
                className="hidden size-7 shrink-0 items-center justify-center rounded-full border border-border bg-background text-muted-foreground md:inline-flex"
                aria-hidden="true"
              >
                <PageIcon className="size-3.5" />
              </span>
              <span
                key={pageLabel}
                className="truncate text-sm text-muted-foreground animate-in fade-in slide-in-from-bottom-1 duration-300"
              >
                {pageLabel}
              </span>
            </header>

            {mobileOpen && (
              <div
                role="dialog"
                aria-label="Mobile Navigation"
                className="space-y-4 border-b border-border bg-sidebar p-4 animate-in slide-in-from-top-2 fade-in duration-200 md:hidden"
              >
                {renderWorkspaceNav(false)}
                <div className="border-t border-border pt-4">{renderAccountFooter(false)}</div>
              </div>
            )}

            <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain scrollbar-transparent px-4 pt-2 pb-8 md:px-9 md:pb-10">
              <div
                key={location.pathname}
                className="flex min-h-0 flex-col gap-6 animate-in fade-in duration-700 fill-mode-both"
              >
                {children}
              </div>
            </main>
          </div>
        </div>
      </div>
    </div>
  );
}

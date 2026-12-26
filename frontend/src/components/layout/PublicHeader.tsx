import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigationType } from 'react-router-dom';
import { ArrowRight, Menu, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/constants';
import { NAV_LINKS } from '@/content/landing';
import { cn } from '@/lib/utils';

/** Goes to the part of the page in the address (/#features), or to the top of a new page. */
function useScrollToLocation() {
  const { pathname, hash } = useLocation();
  const isBackOrFirst = useNavigationType() === 'POP';

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView?.();
    else if (!isBackOrFirst) window.scrollTo(0, 0);
  }, [pathname, hash, isBackOrFirst]);
}

export function PublicHeader() {
  const [isOpen, setIsOpen] = useState(false);
  const { pathname } = useLocation();
  useScrollToLocation();

  const links = NAV_LINKS.map(({ label, to }) => (
    <Link
      key={to}
      to={to}
      onClick={() => setIsOpen(false)}
      aria-current={to === pathname ? 'page' : undefined}
      className={cn(
        'transition-colors hover:text-foreground',
        to === pathname ? 'text-foreground' : 'text-muted-foreground'
      )}
    >
      {label}
    </Link>
  ));

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 text-foreground backdrop-blur-md">
      <nav aria-label="Main navigation">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-6">
          <Link to={ROUTES.HOME} aria-label="WorkSim home">
            <img
              src="/logo.png"
              alt="WorkSim"
              width={140}
              height={50}
              className="h-12 w-auto object-contain dark:invert"
            />
          </Link>
          <div className="hidden items-center gap-8 text-sm md:flex">{links}</div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" className="hidden md:inline-flex" asChild>
              <Link to={ROUTES.LOGIN}>Log in</Link>
            </Button>
            <Button className="h-10 gap-2.5 pr-4 pl-1.5" asChild>
              <Link to={ROUTES.REGISTER}>
                <span className="flex size-7 items-center justify-center rounded-full bg-background text-foreground">
                  <ArrowRight aria-hidden />
                </span>
                Get started
              </Link>
            </Button>
            <Button
              variant="ghost"
              size="icon-lg"
              className="md:hidden"
              aria-label="Menu"
              aria-expanded={isOpen}
              aria-controls="public-menu"
              onClick={() => setIsOpen(!isOpen)}
            >
              {isOpen ? <X /> : <Menu />}
            </Button>
          </div>
        </div>
        <div
          id="public-menu"
          hidden={!isOpen}
          className="border-t border-border/70 px-6 py-5 md:hidden"
        >
          <div className="flex flex-col gap-5">
            {links}
            <Link to={ROUTES.LOGIN} className="text-muted-foreground">
              Log in
            </Link>
          </div>
        </div>
      </nav>
    </header>
  );
}

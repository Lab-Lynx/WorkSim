import { useEffect, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { PublicFooter } from './PublicFooter';
import { PublicHeader } from './PublicHeader';

/** Header, content and footer of a public reading page. */
export default function PublicPage({ children }: { children: ReactNode }): React.JSX.Element {
  const { pathname, hash } = useLocation();

  // A link in the footer opens the next page. Without this, the reader starts at its end.
  useEffect(() => {
    const target = hash ? document.getElementById(hash.slice(1)) : null;
    if (target) target.scrollIntoView();
    else document.documentElement.scrollTop = 0;
  }, [pathname, hash]);

  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="flex-1 px-5 py-14 sm:px-8 sm:py-20">{children}</main>
      <PublicFooter />
    </div>
  );
}

import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import SocialIcon from '@/components/common/SocialIcon';
import { SUPPORT_EMAIL } from '@/config/app.config';
import { ROUTES } from '@/constants';
import { FOOTER_LINKS, NAV_LINKS, SOCIAL_LINKS } from '@/content/landing';

const ICON_LINK = 'text-muted-foreground transition-colors hover:text-foreground';

/** The big name at the end. The upper half is blurred, like in the design. */
function GiantName() {
  const name = (className: string) => (
    <svg viewBox="0 0 1000 152" className={className}>
      <text
        x="0"
        y="149"
        textLength="1000"
        lengthAdjust="spacingAndGlyphs"
        fill="currentColor"
        fontSize="205"
        fontWeight="800"
      >
        WORKSIM
      </text>
    </svg>
  );
  return (
    <div aria-hidden className="relative mt-8 overflow-hidden text-foreground select-none">
      {name('w-full [clip-path:inset(50%_0_0_0)]')}
      {name('absolute inset-0 w-full opacity-80 blur-[6px] [clip-path:inset(-2rem_-2rem_50%_-2rem)] sm:blur-md')}
    </div>
  );
}

export function PublicFooter() {
  return (
    <footer className="dark border-t border-[#4a2a19] bg-[#0a0a0b] px-6 pt-14 text-foreground">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap justify-between gap-10">
          <div>
            <Link to={ROUTES.HOME} aria-label="WorkSim home" className="inline-block">
              <img
                src="/logo.png"
                alt="WorkSim"
                width={140}
                height={50}
                loading="lazy"
                className="h-12 w-auto -translate-x-2 object-contain invert"
              />
            </Link>
            <div className="mt-5 flex gap-5">
              <a href={`mailto:${SUPPORT_EMAIL}`} aria-label="Email" className={ICON_LINK}>
                <Mail className="size-5" aria-hidden />
              </a>
              {SOCIAL_LINKS.map(({ name, href }) => (
                <a
                  key={name}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={name}
                  className={ICON_LINK}
                >
                  <SocialIcon name={name} />
                </a>
              ))}
            </div>
          </div>
          <nav aria-label="Explore" className="text-sm">
            <p className="font-semibold">Explore</p>
            <ul className="mt-4 space-y-3">
              {NAV_LINKS.map(({ label, to }) => (
                <li key={to}>
                  <Link to={to} className={ICON_LINK}>
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="mt-12 flex flex-wrap justify-between gap-x-8 gap-y-4 border-t border-border pt-6 text-xs text-muted-foreground">
          <p>© {new Date().getFullYear()} WorkSim. Practice experience is not employer certification.</p>
          <nav aria-label="Legal" className="flex flex-wrap gap-x-6 gap-y-3">
            {FOOTER_LINKS.map(({ label, to }) => (
              <Link key={to} to={to} className={ICON_LINK}>
                {label}
              </Link>
            ))}
          </nav>
        </div>
        <GiantName />
      </div>
    </footer>
  );
}

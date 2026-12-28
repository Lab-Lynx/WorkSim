import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import SocialIcon from '@/components/common/SocialIcon';
import { SUPPORT_EMAIL } from '@/config/app.config';
import { ROUTES } from '@/constants';
import { FOOTER_LINKS, NAV_LINKS, SOCIAL_LINKS } from '@/content/landing';

const ICON_LINK = 'text-white/55 transition-colors hover:text-white';

/** The big name at the end. The upper half is blurred, like in the design. */
function GiantName() {
  const name = (className: string) => (
    <svg viewBox="0 0 1000 152" className={className}>
      <text
        x="0"
        y="150"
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
    <div
      aria-hidden
      className="relative mt-4 pt-14 text-white select-none sm:mt-6 sm:pt-20"
    >
      {name('block w-full [clip-path:inset(52%_0_0_0)]')}
      {name(
        'pointer-events-none absolute inset-x-0 bottom-0 block w-full overflow-visible opacity-90 blur-[12px] [clip-path:inset(-6rem_-6rem_48%_-6rem)] sm:blur-[18px]'
      )}
    </div>
  );
}

export function PublicFooter() {
  return (
    <footer className="dark relative overflow-hidden bg-[#09090B] px-6 pt-16 text-foreground">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent_0%,rgba(145,92,38,0.28)_18%,rgba(195,126,52,0.6)_50%,rgba(145,92,38,0.28)_82%,transparent_100%)]"
      />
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
                className="h-11 w-auto -translate-x-2 object-contain invert"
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
            <p className="font-semibold text-white">Explore</p>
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
        <div className="mt-12 flex flex-wrap justify-between gap-x-8 gap-y-4 border-t border-white/[0.08] pt-6 text-xs text-white/50">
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

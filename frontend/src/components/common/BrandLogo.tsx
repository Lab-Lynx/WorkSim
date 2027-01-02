import { cn } from '@/lib/utils';

/**
 * The WorkSim brand mark. `public/logo.png` is the full lockup (the "W" plus the
 * "WorkSim" wordmark); `public/icon.png` is the "W" alone. Both are black on a
 * transparent background, so on dark surfaces we swap in the white variants
 * (`logo-white.png` / `icon-white.png`).
 *
 * tone:
 *  - 'auto'  (default) black on the light theme, white on the dark theme.
 *  - 'light' always the black mark (for a surface that is light in both themes).
 *  - 'dark'  always the white mark (for a surface that is dark in both themes).
 */
type Tone = 'auto' | 'light' | 'dark';

function BrandImage({
  light,
  dark,
  className,
  tone,
}: {
  light: string;
  dark: string;
  className?: string;
  tone: Tone;
}) {
  const size = cn('h-8 w-auto', className);
  if (tone === 'light') return <img src={light} alt="WorkSim" className={size} />;
  if (tone === 'dark') return <img src={dark} alt="WorkSim" className={size} />;
  return (
    <>
      <img src={light} alt="WorkSim" className={cn(size, 'dark:hidden')} />
      <img src={dark} alt="" aria-hidden className={cn('hidden', size, 'dark:block')} />
    </>
  );
}

export function BrandMark({ className, tone = 'auto' }: { className?: string; tone?: Tone }) {
  return <BrandImage light="/icon.png" dark="/icon-white.png" tone={tone} className={className} />;
}

export function BrandLogo({ className, tone = 'auto' }: { className?: string; tone?: Tone }) {
  return <BrandImage light="/logo.png" dark="/logo-white.png" tone={tone} className={className} />;
}
